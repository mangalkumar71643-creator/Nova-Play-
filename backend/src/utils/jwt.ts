import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface JwtPayload {
  userId: string;
  role: "USER" | "ADMIN";
  /** Issued at (seconds), set by jsonwebtoken. */
  iat?: number;
}

/**
 * No session expires (owner's choice, 2026-11-10), for players and the admin panel alike: they log
 * out only by choosing to, or when an admin bans the account (checked on every request,
 * middleware/auth.ts), or the account is deleted.
 */
export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret);
}

/** A full session token. A scoped token (the live chat's) is refused: it must not open the account. */
export function verifyToken(token: string): JwtPayload {
  const payload = jwt.verify(token, env.jwtSecret) as JwtPayload & { scope?: string };
  if (payload.scope !== undefined || typeof payload.userId !== "string") throw new Error("Not a session token");
  return payload;
}

// A separate, short-lived, scope-limited token for the browser-based Live
// Support chat page (see support.routes.ts) — deliberately not the same
// long-lived session token, since this one travels in a URL the app opens
// in the device browser (Linking.openURL) and shouldn't be a full-access
// credential if it leaks via browser history.
export interface ChatTokenPayload {
  userId: string;
  scope: "chat";
}

export function signChatToken(userId: string): string {
  return jwt.sign({ userId, scope: "chat" }, env.jwtSecret, { expiresIn: "2h" });
}

export function verifyChatToken(token: string): ChatTokenPayload {
  const payload = jwt.verify(token, env.jwtSecret) as ChatTokenPayload;
  if (payload.scope !== "chat") {
    throw new Error("Invalid token scope");
  }
  return payload;
}

// The question a finger login (passkeyService.ts) has to answer, kept by the browser between the two requests. Signed,
// so it can't be changed, and scoped, so it can't be used as a session.
export interface PasskeyState {
  /** login; save: from a logged-in panel; ask: from the login page, to be approved in the panel. */
  scope: "passkey-login" | "passkey-save" | "passkey-ask";
  challenge: string;
  /** Saving a finger from the panel: for this admin. */
  userId?: string;
  /** ... who also gave the password. */
  password?: boolean;
}

export function signPasskeyState(state: PasskeyState): string {
  return jwt.sign(state, env.jwtSecret, { expiresIn: "5m" });
}

export function verifyPasskeyState(token: string, scope: PasskeyState["scope"]): PasskeyState {
  const state = jwt.verify(token, env.jwtSecret) as PasskeyState;
  if (state.scope !== scope || typeof state.challenge !== "string") throw new Error("Invalid token scope");
  return state;
}
