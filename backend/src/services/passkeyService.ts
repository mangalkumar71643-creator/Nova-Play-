import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { AuthenticationResponseJSON, AuthenticatorTransportFuture, RegistrationResponseJSON } from "@simplewebauthn/server";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { type PasskeyState, signPasskeyState, verifyPasskeyState } from "../utils/jwt";
import { alertAdmins } from "./adminAlertService";
import { openAdminSession } from "./authService";

/**
 * Finger login of the admin panel: a passkey (WebAuthn). The phone keeps it in the admin's Google account, so it is
 * still there after the admin app was uninstalled, or on a new phone with the same Google account. The phone asks for
 * the finger (or its screen lock) and signs our one-time question; the server only has the public key.
 *
 * Saving a finger needs a logged-in panel, not the password: the admin panel's sessions never end, so whoever holds one
 * already controls the panel. The admin's phones get an alert each time a finger is saved.
 */

/** The panel's address. A passkey belongs to it: changing it makes every saved finger useless. */
const PANEL_ORIGIN = process.env.PANEL_ORIGIN ?? "https://novaplay-server.vercel.app";
const RP_ID = new URL(PANEL_ORIGIN).hostname;

/** The admin app (admin-app/), which opens the panel in a web view: its package and the SHA-256 of its signing key. */
const ADMIN_APP = {
  packageName: "com.novaplay.adminpanel",
  certSha256: "5E:C8:03:5F:33:85:7E:3A:7C:0C:3C:53:6B:82:5D:E0:06:27:61:D8:85:B4:B4:70:33:75:5D:A1:20:BC:05:A4",
};

/** Chrome signs with the panel's address; the admin app's web view signs with the app's own key instead. */
const ORIGINS = [PANEL_ORIGIN, `android:apk-key-hash:${Buffer.from(ADMIN_APP.certSha256.replace(/:/g, ""), "hex").toString("base64url")}`];

/** /.well-known/assetlinks.json: Google lets the admin app use the panel's passkeys only when this names it. */
export const ASSET_LINKS = [
  {
    relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
    target: { namespace: "android_app", package_name: ADMIN_APP.packageName, sha256_cert_fingerprints: [ADMIN_APP.certSha256] },
  },
];

const MAX_PASSKEYS = 10;
const LINK_MINUTES = 10;

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

// Loaded on first use: only the admin's own login needs it, not every start of the server.
const webauthn = () => import("@simplewebauthn/server");

function readState(token: string, scope: PasskeyState["scope"]) {
  try {
    return verifyPasskeyState(token, scope);
  } catch {
    throw new ApiError(400, "That took too long. Please try again.");
  }
}

async function adminById(id: string | null | undefined) {
  const user = id ? await prisma.user.findUnique({ where: { id } }) : null;
  if (!user || user.role !== "ADMIN" || user.isBanned) throw new ApiError(403, "Admins only");
  return user;
}

/** What saved it, in words, for the list in Settings. */
function deviceName(userAgent: string) {
  if (/; wv\)/.test(userAgent)) return "NovaPlay Admin app";
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Firefox\//.test(userAgent) ? "Firefox" : /Chrome\//.test(userAgent) ? "Chrome" : /Safari\//.test(userAgent) ? "Safari" : "Browser";
  const system = /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iPhone" : /Windows/.test(userAgent) ? "Windows" : /Mac OS/.test(userAgent) ? "Mac" : /Linux/.test(userAgent) ? "Linux" : "";
  return system ? `${browser} on ${system}` : browser;
}

export async function listPasskeys(userId: string) {
  return prisma.adminPasskey.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, createdAt: true, lastUsedAt: true } });
}

export async function removePasskey(userId: string, id: string) {
  await prisma.adminPasskey.deleteMany({ where: { id, userId } });
  return listPasskeys(userId);
}

// --- Saving a finger ---

async function saveOptions(userId: string, ticket?: string) {
  const user = await adminById(userId);
  const saved = await prisma.adminPasskey.findMany({ where: { userId } });
  if (saved.length >= MAX_PASSKEYS) throw new ApiError(400, `Only ${MAX_PASSKEYS} finger logins can be saved. Remove an old one in Settings first.`);
  const { generateRegistrationOptions } = await webauthn();
  const options = await generateRegistrationOptions({
    rpName: "NovaPlay Admin",
    rpID: RP_ID,
    userID: new Uint8Array(Buffer.from(user.id)),
    userName: user.email ?? "admin",
    userDisplayName: "NovaPlay Admin",
    attestationType: "none",
    excludeCredentials: saved.map((p) => ({ id: p.credentialId, transports: transportsOf(p.transports) })),
    // "required": kept so that the login page finds it without an email, and always behind the finger or screen lock.
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  return { options, state: signPasskeyState({ scope: "passkey-save", challenge: options.challenge, userId, ticket }) };
}

const transportsOf = (v: string) => (v ? (v.split(",") as AuthenticatorTransportFuture[]) : undefined);

async function savePasskey(state: PasskeyState, response: RegistrationResponseJSON, userAgent: string) {
  const user = await adminById(state.userId);
  const { verifyRegistrationResponse } = await webauthn();
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: state.challenge,
    expectedOrigin: ORIGINS,
    expectedRPID: RP_ID,
    requireUserVerification: true,
  }).catch((err: Error) => {
    console.error("[passkey] save refused:", err.message);
    return null;
  });
  if (!result?.verified) throw new ApiError(400, "The phone's answer could not be checked. Please try again.");
  const { credential } = result.registrationInfo;
  const name = deviceName(userAgent);
  try {
    await prisma.$transaction(async (tx) => {
      // The link works once: of two answers at the same moment only one finds it.
      if (state.ticket && !(await tx.adminPasskeyTicket.deleteMany({ where: { id: state.ticket, userId: user.id } })).count) {
        throw new ApiError(410, "This link was already used. Make a new one in the admin app.");
      }
      await tx.adminPasskey.create({
        data: {
          userId: user.id,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey),
          counter: BigInt(credential.counter),
          transports: (credential.transports ?? []).join(","),
          name,
        },
      });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(409, "This finger login is already saved.");
    throw err;
  }
  await alertAdmins({
    title: "👆 Finger login saved",
    body: `${name} can now open the admin panel with a finger.\nNot you? Settings → Finger login → Remove.`,
    tag: "passkey",
    page: "settings",
  });
  return listPasskeys(user.id);
}

export const passkeyOptions = (userId: string) => saveOptions(userId);

export async function addPasskey(userId: string, stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-save");
  if (state.userId !== userId || state.ticket) throw new ApiError(400, "Please try again.");
  return savePasskey(state, response, userAgent);
}

// --- Saving it in Chrome from an admin app that can't do it itself (before 1.6): a one-time link ---

export async function makePasskeyLink(userId: string) {
  const code = randomBytes(18).toString("base64url");
  // One open link per admin: making a new one ends the one before.
  await prisma.$transaction([
    prisma.adminPasskeyTicket.deleteMany({ where: { userId } }),
    prisma.adminPasskeyTicket.create({ data: { id: sha256(code), userId, expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000) } }),
  ]);
  return { url: `${PANEL_ORIGIN}/admin.html#finger=${code}`, minutes: LINK_MINUTES };
}

export async function linkPasskeyOptions(code: string) {
  const ticket = await prisma.adminPasskeyTicket.findUnique({ where: { id: sha256(code) } });
  if (!ticket?.userId || ticket.expiresAt < new Date()) throw new ApiError(410, "This link has ended or was already used. Make a new one in the admin app.");
  return saveOptions(ticket.userId, ticket.id);
}

export async function addPasskeyByLink(stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-save");
  if (!state.ticket) throw new ApiError(400, "Please try again.");
  await savePasskey(state, response, userAgent);
  return { ok: true };
}

// --- Logging in ---

export async function loginPasskeyOptions() {
  const { generateAuthenticationOptions } = await webauthn();
  const options = await generateAuthenticationOptions({ rpID: RP_ID, userVerification: "required" });
  return { options, state: signPasskeyState({ scope: "passkey-login", challenge: options.challenge }) };
}

export async function loginWithPasskey(stateToken: string, response: AuthenticationResponseJSON) {
  const state = readState(stateToken, "passkey-login");
  const passkey = await prisma.adminPasskey.findUnique({ where: { credentialId: response.id } });
  if (!passkey) throw new ApiError(401, "This finger login was removed from NovaPlay. Log in with your password and save it again in Settings.");
  const { verifyAuthenticationResponse } = await webauthn();
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: state.challenge,
    expectedOrigin: ORIGINS,
    expectedRPID: RP_ID,
    requireUserVerification: true,
    credential: {
      id: passkey.credentialId,
      publicKey: new Uint8Array(passkey.publicKey),
      counter: Number(passkey.counter),
      transports: transportsOf(passkey.transports),
    },
  }).catch((err: Error) => {
    console.error("[passkey] login refused:", err.message);
    return null;
  });
  if (!result?.verified) throw new ApiError(401, "The finger login could not be checked. Please try again.");
  const user = await adminById(passkey.userId);
  try {
    await prisma.$transaction([
      prisma.adminPasskeyTicket.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
      // Each question is answered once: the same answer sent again finds its row here.
      prisma.adminPasskeyTicket.create({ data: { id: sha256(state.challenge), expiresAt: new Date(Date.now() + 10 * 60_000) } }),
      prisma.adminPasskey.update({ where: { id: passkey.id }, data: { counter: BigInt(result.authenticationInfo.newCounter), lastUsedAt: new Date() } }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(401, "That took too long. Please try again.");
    throw err;
  }
  return openAdminSession(user);
}
