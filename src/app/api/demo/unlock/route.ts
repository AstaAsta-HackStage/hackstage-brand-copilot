/**
 * GET /api/demo/unlock?key=… — presenter unlock for the hidden "Reset demo" control (owner: P1).
 * Opened once on the stage laptop. On a match with DEMO_RESET_SECRET (timing-safe, server-side) it sets
 * the httpOnly cookie `hs_presenter` (12 h, secure, sameSite=strict) and redirects to /agency, so the
 * key leaves the address bar. The topbar then shows the reset dot and POST /api/demo/reset accepts it.
 * No `dynamic` export: cacheComponents is on, and reading request.url already makes this request-time.
 */
import { NextResponse, type NextRequest } from "next/server";
import { mintPresenterToken, PRESENTER_COOKIE, PRESENTER_MAX_AGE_S, unlockKeyMatches } from "@/lib/presenter";

const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  const token = mintPresenterToken();
  if (!token) {
    // Production without DEMO_RESET_SECRET: no unlock possible.
    return NextResponse.json({ ok: false, error: "reset disabled" }, { status: 503, headers: NO_STORE });
  }
  if (!unlockKeyMatches(key)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const res = NextResponse.redirect(new URL("/agency", request.url), { status: 303, headers: NO_STORE });
  res.cookies.set(PRESENTER_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: PRESENTER_MAX_AGE_S,
  });
  return res;
}
