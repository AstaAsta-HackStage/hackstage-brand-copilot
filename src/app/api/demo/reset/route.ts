/**
 * POST /api/demo/reset — hidden "Reset Demo" button in the topbar (owner: P1).
 * SERVER ONLY: uses the service-role client; only error messages leave the server, never keys.
 * No `dynamic` export: cacheComponents is on (where it's unsupported) and POST handlers are never cached.
 */
import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ ok: true, source: "mock" }, { headers: NO_STORE });
  }
  try {
    const { error } = await createAdminSupabase().rpc("reset_demo");
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, source: "live" }, { headers: NO_STORE });
  } catch (e) {
    const message = e instanceof Error ? e.message : "reset_demo failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: NO_STORE });
  }
}
