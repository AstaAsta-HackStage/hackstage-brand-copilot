/**
 * POST /api/demo/reset — hidden "Reset Demo" button in the topbar (owner: P1).
 * SERVER ONLY: uses the service-role client; only error messages leave the server, never keys.
 * Guard: when DEMO_RESET_SECRET is set, the `x-demo-secret` header must match it
 * (low-stakes demo guard, not real auth — the client copy ships in the bundle).
 * When unset (local dev), the reset is open.
 * No `dynamic` export: cacheComponents is on (where it's unsupported) and POST handlers are never cached.
 */
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

/** Constant-time compare; length mismatch fails without calling timingSafeEqual (it throws on unequal lengths). */
function secretMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.DEMO_RESET_SECRET;
  if (secret && !secretMatches(request.headers.get("x-demo-secret") ?? "", secret)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ ok: true, source: "mock" }, { headers: NO_STORE });
  }
  try {
    // v2 returns { deleted: {...}, reset: {...} }; v1 returned void (null).
    const { data, error } = await createAdminSupabase().rpc("reset_demo");
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, source: "live", summary: data ?? null }, { headers: NO_STORE });
  } catch (e) {
    const message = e instanceof Error ? e.message : "reset_demo failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: NO_STORE });
  }
}
