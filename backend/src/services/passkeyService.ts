import { createHash, randomBytes, randomInt } from "node:crypto";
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
 * The first finger needs no password (the owner didn't know it): it is put on the login page, which shows a number, and
 * the admin types that number in a panel that is still logged in (an admin app that can't save fingers itself). Anyone can
 * open the login page, so without that number typed in, nothing they put there gets in. Once a finger has logged in, that
 * way is closed for good (Setting "fingerLoginUsed") and every further finger needs the password, in Settings.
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
const USED_KEY = "fingerLoginUsed";
const ASK_MINUTES = 15;
/** Fingers waiting for approval at one time: the login page is public, so it can't fill the table. */
const MAX_WAITING = 20;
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

/** No finger has logged in yet: the first one may still be added without the password. */
async function firstFingerOpen() {
  return !(await prisma.setting.findUnique({ where: { key: USED_KEY } }));
}

/** For the login page: whether to offer "add my finger" or "log in with finger". */
export async function passkeyStatus() {
  const [open, saved] = await Promise.all([firstFingerOpen(), prisma.adminPasskey.count()]);
  return { open, saved: saved > 0 };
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

async function storePasskey(userId: string, passkey: NewPasskey, alsoDo: Prisma.PrismaPromise<unknown>[] = []) {
  if ((await prisma.adminPasskey.count({ where: { userId } })) >= MAX_PASSKEYS) {
    throw new ApiError(400, `Only ${MAX_PASSKEYS} finger logins can be saved. Remove an old one in Settings first.`);
  }
  try {
    await prisma.$transaction([...alsoDo, prisma.adminPasskey.create({ data: { userId, ...passkey } })]);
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
  return listPasskeys(userId);
}

/** From a logged-in panel on the phone itself. After the first finger login: with the password. */
export async function passkeyOptions(userId: string, password: string | undefined) {
  const user = await adminById(userId);
  if (password) {
    if (!user.passwordHash || !(await comparePassword(password, user.passwordHash))) throw new ApiError(400, "Current password is wrong.");
  } else if (!(await firstFingerOpen())) {
    throw new ApiError(400, "Enter the admin password to add a finger.");
  }
  const options = await creationOptions(await prisma.adminPasskey.findMany({ where: { userId } }));
  return { options, state: signPasskeyState({ scope: "passkey-save", challenge: options.challenge, userId, password: !!password }) };
}

export async function addPasskey(userId: string, stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-save");
  if (state.userId !== userId || !(state.password || (await firstFingerOpen()))) throw new ApiError(400, "Please try again.");
  await adminById(userId);
  return storePasskey(userId, await checkCreated(state.challenge, response, userAgent));
}

// --- The first finger, put on the login page and approved in a logged-in panel ---

const CLOSED = "A finger is already in use. Log in, then add another one in Settings with the password.";

export async function askPasskeyOptions() {
  if (!(await firstFingerOpen())) throw new ApiError(409, CLOSED);
  const options = await creationOptions([]);
  return { options, state: signPasskeyState({ scope: "passkey-ask", challenge: options.challenge }) };
}

export async function askPasskey(stateToken: string, response: RegistrationResponseJSON, userAgent: string) {
  const state = readState(stateToken, "passkey-ask");
  if (!(await firstFingerOpen())) throw new ApiError(409, CLOSED);
  const passkey = await checkCreated(state.challenge, response, userAgent);
  await prisma.adminPasskeyRequest.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  if ((await prisma.adminPasskeyRequest.count()) >= MAX_WAITING) throw new ApiError(429, "Too many tries. Please wait 15 minutes.");
  const secret = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + ASK_MINUTES * 60_000);
  // Every waiting finger has its own number (unique), so the number typed in the panel can only mean one of them.
  for (let tries = 0; ; tries++) {
    const code = String(randomInt(1000, 10_000));
    try {
      await prisma.adminPasskeyRequest.create({ data: { id: sha256(secret), code, ...passkey, expiresAt } });
      return { code, secret, expiresAt };
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") || tries >= 5) throw err;
    }
  }
}

/** The login page asks this while it shows the number. */
export async function askedPasskeyStatus(secret: string) {
  const asked = await prisma.adminPasskeyRequest.findUnique({ where: { id: sha256(secret) } });
  return { state: asked?.approvedAt ? "approved" : asked && asked.expiresAt > new Date() ? "waiting" : "ended" };
}

/** The number typed in the logged-in panel. */
export async function approvePasskey(userId: string, code: string) {
  await adminById(userId);
  if (!(await firstFingerOpen())) throw new ApiError(409, CLOSED);
  const now = new Date();
  const asked = await prisma.adminPasskeyRequest.findFirst({ where: { code, approvedAt: null, expiresAt: { gt: now } } });
  if (!asked) throw new ApiError(400, "This number is wrong or too old. Put your finger on the website again and type the new number.");
  const { credentialId, publicKey, counter, transports, name } = asked;
  return storePasskey(userId, { credentialId, publicKey: Buffer.from(publicKey), counter, transports, name }, [
    // Fingers added before that never logged in: this one took their place in the Google account.
    prisma.adminPasskey.deleteMany({ where: { userId, lastUsedAt: null } }),
    prisma.adminPasskeyRequest.update({ where: { id: asked.id }, data: { approvedAt: now } }),
  ]);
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
