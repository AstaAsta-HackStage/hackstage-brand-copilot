/**
 * Presenter unlock for the hidden "Reset demo" control (owner: P2 since Dec 13, ex-P1). SERVER ONLY (node:crypto, server env).
 *
 * GET /api/demo/unlock?key=… checks the key against DEMO_RESET_SECRET and sets the httpOnly cookie
 * `hs_presenter` = `<expiryMs>.<hmac>`; HMAC-SHA256 keyed with DEMO_RESET_SECRET, so a hand-made
 * `hs_presenter=1` is worthless and rotating the secret logs every presenter out.
 * The secret itself never reaches the browser (no NEXT_PUBLIC_ copy).
 *
 * DEMO_RESET_SECRET unset: production refuses everything; local dev signs with a fixed dev key so
 * `/api/demo/unlock?key=dev` works on localhost without any env.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const PRESENTER_COOKIE = "hs_presenter";
export const PRESENTER_MAX_AGE_S = 12 * 60 * 60;

const DEV_SIGNING_KEY = "hs-local-dev-presenter";

/** The configured secret, or null. */
export function resetSecret(): string | null {
  return process.env.DEMO_RESET_SECRET || null;
}

/** Key used to sign the cookie: the secret; a fixed key in local dev; null in production without a secret. */
function signingKey(): string | null {
  const secret = resetSecret();
  if (secret) return secret;
  return process.env.NODE_ENV === "production" ? null : DEV_SIGNING_KEY;
}

/** Constant-time compare; a length mismatch fails without calling timingSafeEqual (it throws on unequal lengths). */
export function safeEqual(given: string, expected: string): boolean {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(key: string, exp: number): string {
  return createHmac("sha256", key).update(`${PRESENTER_COOKIE}:${exp}`).digest("base64url");
}

/** A fresh cookie value valid for 12 h, or null when unlocking is impossible (production without a secret). */
export function mintPresenterToken(now = Date.now()): string | null {
  const key = signingKey();
  if (!key) return null;
  const exp = now + PRESENTER_MAX_AGE_S * 1000;
  return `${exp}.${sign(key, exp)}`;
}

/**
 * True when the cookie value is a valid, unexpired token signed with the current key.
 * The clock is read only once there is a token: Next prerenders the topbar without cookies, and reading the
 * time during a prerender is an error under cacheComponents.
 */
export function isPresenterToken(value: string | undefined, now?: number): boolean {
  const key = signingKey();
  if (!key || !value) return false;
  const dot = value.indexOf(".");
  if (dot <= 0) return false;
  const exp = Number(value.slice(0, dot));
  if (!Number.isSafeInteger(exp) || exp <= (now ?? Date.now())) return false;
  return safeEqual(value.slice(dot + 1), sign(key, exp));
}

/** Does the unlock key open the presenter mode? With a secret: timing-safe match. Local dev without one: any key. */
export function unlockKeyMatches(key: string): boolean {
  const secret = resetSecret();
  if (secret) return safeEqual(key, secret);
  return process.env.NODE_ENV !== "production" && key.length > 0;
}
