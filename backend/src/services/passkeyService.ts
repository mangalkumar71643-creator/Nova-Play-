import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { AuthenticationResponseJSON, AuthenticatorTransportFuture, RegistrationResponseJSON } from "@simplewebauthn/server";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { comparePassword } from "../utils/password";
import { type PasskeyState, signPasskeyState, verifyPasskeyState } from "../utils/jwt";
import { alertAdmins } from "./adminAlertService";
import { openAdminSession } from "./authService";

/**
 * Finger login of the admin panel: a passkey (WebAuthn). The phone keeps it in the admin's Google account, so it is
 * still there after the admin app was uninstalled, or on a new phone with the same Google account. The phone asks for
 * the finger (or its screen lock) and signs our one-time question; the server only has the public key.
 *
 * The first finger needs no password (the owner didn't know it): it is put on the login page and is in at once. Anyone can
 * open the login page, so that works only for a short time after a panel that is still logged in was opened (the admin app on
 * the same phone). With the first finger that way closes, and every further finger needs the password, in Settings.
 * The admin's phones get an alert each time a finger is saved.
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
/** Set by the first finger login ever: from then on the way without the password never opens again. */
const USED_KEY = "fingerLoginUsed";
/** "<admin's id> <until, ms>": the login page may add the first finger, for the admin whose panel was opened last. */
const OPEN_KEY = "fingerLoginOpen";
const OPEN_MINUTES = 30;
/** The same for every finger, so putting it again replaces the passkey in the Google account instead of adding one. */
const USER_HANDLE = new Uint8Array(createHash("sha256").update("novaplay-admin").digest());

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

const transportsOf = (v: string) => (v ? (v.split(",") as AuthenticatorTransportFuture[]) : undefined);

/** No finger saved, and none ever logged in: the first one may be added without the password. */
async function firstFingerFree() {
  const [used, saved] = await Promise.all([prisma.setting.findUnique({ where: { key: USED_KEY } }), prisma.adminPasskey.count()]);
  return !used && saved === 0;
}

/** The logged-in panel's list. Showing it also opens the login page for the first finger, for OPEN_MINUTES. */
export async function panelPasskeys(userId: string) {
  const [list, free] = await Promise.all([listPasskeys(userId), firstFingerFree()]);
  if (free) {
    const value = `${userId} ${Date.now() + OPEN_MINUTES * 60_000}`;
    await prisma.setting.upsert({ where: { key: OPEN_KEY }, update: { value }, create: { key: OPEN_KEY, value } });
  }
  return { list, free, minutes: OPEN_MINUTES };
}

/** Whose first finger the login page may add now. */
async function openFor() {
  const row = await prisma.setting.findUnique({ where: { key: OPEN_KEY } });
  const [userId, until] = (row?.value ?? "").split(" ");
  return row && Number(until) > Date.now() && (await firstFingerFree()) ? { userId, value: row.value } : null;
}

/** For the login page: "add my finger" (free; open: right now) or "log in with finger". */
export async function passkeyStatus() {
  const [free, open] = await Promise.all([firstFingerFree(), openFor()]);
  return { free, open: !!open };
}

async function creationOptions(exclude: { credentialId: string; transports: string }[]) {
  const { generateRegistrationOptions } = await webauthn();
  return generateRegistrationOptions({
    rpName: "NovaPlay Admin",
    rpID: RP_ID,
    userID: USER_HANDLE,
    // Not the login email: the login page's question is public.
    userName: "NovaPlay Admin",
    userDisplayName: "NovaPlay Admin",
    attestationType: "none",
    excludeCredentials: exclude.map((p) => ({ id: p.credentialId, transports: transportsOf(p.transports) })),
    // "required": kept so that the login page finds it without an email, and always behind the finger or screen lock.
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
}

/** Checks the phone's answer to creationOptions; what has to be stored of it. */
async function checkCreated(challenge: string, response: RegistrationResponseJSON, userAgent: string) {
  const { verifyRegistrationResponse } = await webauthn();
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: ORIGINS,
    expectedRPID: RP_ID,
    requireUserVerification: true,
  }).catch((err: Error) => {
    console.error("[passkey] save refused:", err.message);
    return null;
  });
  if (!result?.verified) throw new ApiError(400, "The phone's answer could not be checked. Please try again.");
  const { credential } = result.registrationInfo;
  return {
    credentialId: credential.id,
    publicKey: Buffer.from(credential.publicKey),
    counter: BigInt(credential.counter),
    transports: (credential.transports ?? []).join(","),
    name: deviceName(userAgent),
  };
}

type NewPasskey = Awaited<ReturnType<typeof checkCreated>>;

/** first: the login page's permission (OPEN_KEY's value), which this uses up. */
async function storePasskey(userId: string, passkey: NewPasskey, first?: string) {
  if ((await prisma.adminPasskey.count({ where: { userId } })) >= MAX_PASSKEYS) {
    throw new ApiError(400, `Only ${MAX_PASSKEYS} finger logins can be saved. Remove an old one in Settings first.`);
  }
  try {
    await prisma.$transaction(async (tx) => {
      const used = await tx.setting.deleteMany({ where: { key: OPEN_KEY, ...(first ? { value: first } : {}) } });
      if (first && !used.count) throw new ApiError(409, CLOSED);
      await tx.adminPasskey.create({ data: { userId, ...passkey } });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(409, "This finger login is already saved.");
    throw err;
  }
  await alertAdmins({
    title: "👆 Finger login saved",
    body: `${passkey.name} can now open the admin panel with a finger.\nNot you? Settings → Finger login → Remove.`,
    tag: "passkey",
    page: "settings",
  });
}

/** From a logged-in panel on the phone itself. Every finger after the first: with the password. */
export async function passkeyOptions(userId: string, password: string | undefined) {
  const user = await adminById(userId);
  if (password) {
    if (!user.passwordHash || !(await comparePassword(password, user.passwordHash))) throw new ApiError(400, "Current password is wrong.");
  } else if (!(await firstFingerFree())) {
    throw new ApiError(400, "Enter the admin password to add a finger.");
  }
  const options = await creationOptions(await prisma.adminPasskey.findMany({ where: { userId } }));
  return { options, state: signPasskeyState({ scope: "passkey-save", challenge: options.challenge, userId, password: !!password }) };
}

export async function addPasskey(userId: string, stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-save");
  if (state.userId !== userId || !(state.password || (await firstFingerFree()))) throw new ApiError(400, "Please try again.");
  await adminById(userId);
  await storePasskey(userId, await checkCreated(state.challenge, response, userAgent));
  return listPasskeys(userId);
}

// --- The first finger, on the login page ---

const CLOSED = "Open your NovaPlay Admin app first (the one that is already logged in), then come back here and try again.";

export async function firstPasskeyOptions() {
  const open = await openFor();
  if (!open) throw new ApiError(409, CLOSED);
  const options = await creationOptions([]);
  return { options, state: signPasskeyState({ scope: "passkey-first", challenge: options.challenge, userId: open.userId }) };
}

/** Saves it and logs the admin in. */
export async function addFirstPasskey(stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-first");
  const open = await openFor();
  if (!open || open.userId !== state.userId) throw new ApiError(409, CLOSED);
  const user = await adminById(open.userId);
  await storePasskey(user.id, await checkCreated(state.challenge, response, userAgent), open.value);
  return openAdminSession(user);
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
      prisma.setting.upsert({ where: { key: USED_KEY }, update: {}, create: { key: USED_KEY, value: new Date().toISOString() } }),
      prisma.adminPasskey.update({ where: { id: passkey.id }, data: { counter: BigInt(result.authenticationInfo.newCounter), lastUsedAt: new Date() } }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(401, "That took too long. Please try again.");
    throw err;
  }
  return openAdminSession(user);
}
