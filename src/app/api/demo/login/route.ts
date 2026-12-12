/**
 * GET /api/demo/login?as=<email>&next=<path> — local-only shortcut into a demo account (owner: P2).
 * Signs in with DEMO_ACCOUNT_PASSWORD from .env.local and redirects to `next` or the role's page, so the team
 * can test pages and routes with a session without typing the password. Production answers 404: there,
 * everyone signs in on /login.
 */
import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_ROLES, ROLE_HOME } from "@/lib/routes";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ApiError } from "@/types/schema";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json<ApiError>({ error: "Nu există" }, { status: 404, headers: NO_STORE });
  }
  const email = request.nextUrl.searchParams.get("as");
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!email || !password) {
    return NextResponse.json<ApiError>(
      { error: "Trimite ?as=<email> și pune DEMO_ACCOUNT_PASSWORD în .env.local" },
      { status: 400, headers: NO_STORE },
    );
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return NextResponse.json<ApiError>({ error: `Login eșuat: ${error.message}` }, { status: 401, headers: NO_STORE });
  }

  const role = ACCOUNT_ROLES.find((r) => r === data.user.app_metadata.role);
  const asked = request.nextUrl.searchParams.get("next");
  // Only a path on this site, so the link can't send anyone elsewhere.
  const next = asked?.startsWith("/") && !asked.startsWith("//") ? asked : role ? ROLE_HOME[role] : "/";
  return NextResponse.redirect(new URL(next, request.url), { status: 303, headers: NO_STORE });
}
