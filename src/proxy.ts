/**
 * Session refresh and page access (owner: P2).
 * - Server pages can read cookies but not set them, so an expired access token is refreshed here and written back.
 * - `/agency`, `/creator` and `/admin` need an account (PROTECTED_PAGES): without one → `/login?next=<path>`,
 *   with the wrong role → that role's own page. Pitch and `/brand` stay public.
 * Route handlers check access themselves (src/lib/auth.ts), so /api is left out.
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_ROLES, PROTECTED_PAGES, ROLE_HOME, ROUTES } from "@/lib/routes";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  const { pathname, search } = request.nextUrl;
  const page = PROTECTED_PAGES.find((p) => pathname === p.prefix || pathname.startsWith(`${p.prefix}/`));
  if (!page) return response;

  const metaRole = (data?.claims.app_metadata as Record<string, unknown> | undefined)?.role;
  const role = ACCOUNT_ROLES.find((r) => r === metaRole);
  if (role && page.roles.includes(role)) return response;

  const target = request.nextUrl.clone();
  target.search = "";
  if (role) {
    target.pathname = ROLE_HOME[role];
  } else {
    target.pathname = ROUTES.login;
    target.searchParams.set("next", `${pathname}${search}`);
  }
  const redirect = NextResponse.redirect(target);
  // Keep a refreshed session even when the page is not the one asked for.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|assets|demo-samples|icons|favicon.ico|manifest.json|.*\\.(?:png|jpg|jpeg|svg|webp|mp4|mp3|pdf)$).*)"],
};
