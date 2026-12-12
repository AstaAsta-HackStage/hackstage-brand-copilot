/**
 * Demo Safe Mode (owner: P1). Toggled from the topbar; stored in a cookie so
 * BOTH client components and route handlers (P2/P3) can read it.
 * When ON, AI routes should answer from the Cached Safe Fallback
 * (meta.source = "cache") instead of calling Gemini/Exa/ElevenLabs live.
 */
export const DEMO_SAFE_COOKIE = "hs_demo_safe";

/** Route handlers: `isDemoSafe(request)` */
export function isDemoSafe(req: { cookies: { get(name: string): { value: string } | undefined }; headers?: Headers }) {
  if (req.headers?.get("x-demo-safe") === "1") return true;
  return req.cookies.get(DEMO_SAFE_COOKIE)?.value === "1";
}

/** Client: read/write the cookie. */
export function readDemoSafeClient(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${DEMO_SAFE_COOKIE}=1`);
}

export function writeDemoSafeClient(on: boolean) {
  document.cookie = `${DEMO_SAFE_COOKIE}=${on ? "1" : "0"}; path=/; max-age=${60 * 60 * 48}; samesite=lax`;
}
