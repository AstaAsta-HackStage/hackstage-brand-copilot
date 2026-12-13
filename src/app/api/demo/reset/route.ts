/**
 * POST /api/demo/reset — "Reset demo" in the topbar and on /admin (owner: P2 since Dec 13, ex-P1).
 * Runs reset_demo() and then writes the seed v5 rows over it (./seed-v5.ts), whichever version the database runs.
 * SERVER ONLY: uses the service-role client; only error messages leave the server, never keys.
 * Guard: a signed-in super admin, OR a valid `hs_presenter` cookie (from GET /api/demo/unlock?key=…), OR an
 * `x-demo-secret` header equal to DEMO_RESET_SECRET (timing-safe). The secret is never shipped to the browser.
 * DEMO_RESET_SECRET unset: refused in production; open in local dev.
 * No `dynamic` export: cacheComponents is on (where it's unsupported) and POST handlers are never cached.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { isPresenterToken, PRESENTER_COOKIE, resetSecret, safeEqual } from "@/lib/presenter";
import { writeSeedV5 } from "./seed-v5";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const superAdmin = (await getSessionUser())?.role === "super_admin";
  const secret = resetSecret();
  if (!superAdmin && !secret && process.env.NODE_ENV === "production") {
    return NextResponse.json({ ok: false, error: "reset disabled" }, { status: 503, headers: NO_STORE });
  }
  if (!superAdmin && secret) {
    const header = request.headers.get("x-demo-secret");
    const authorized =
      isPresenterToken(request.cookies.get(PRESENTER_COOKIE)?.value) || (header !== null && safeEqual(header, secret));
    if (!authorized) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ ok: true, source: "mock" }, { headers: NO_STORE });
  }
  try {
    // v2+ returns { deleted: {...}, reset: {...} }; v1 returned void (null).
    const db = createAdminSupabase();
    const { data, error } = await db.rpc("reset_demo");
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500, headers: NO_STORE });
    }
    const seedV5 = await writeSeedV5(db);
    return NextResponse.json({ ok: true, source: "live", summary: data ?? null, seedV5 }, { headers: NO_STORE });
  } catch (e) {
    const message = e instanceof Error ? e.message : "reset_demo failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: NO_STORE });
  }
}
