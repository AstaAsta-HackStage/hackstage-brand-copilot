/**
 * Route map (owner: P2 since Dec 13, ex-P1). The Role Switcher links here.
 * P4 creates:  src/app/(agency)/agency/page.tsx   src/app/(creator)/creator/page.tsx
 * P5 creates:  src/app/(brand)/brand/page.tsx      src/app/pitch/[slug]/page.tsx
 * Shared query params (read with nuqs): ?agency=<slug>&campaign=<uuid>
 */
import type { Role } from "@/types/schema";

export const ROUTES = {
  home: "/",
  agency: "/agency",
  creator: "/creator",
  brand: "/brand",
  admin: "/admin",
  login: "/login",
  pitch: (slug: string) => `/pitch/${slug}`,
} as const;

/** Signed-in account roles (Supabase `app_metadata.role`). Client-safe: the login page and the topbar use them. */
export const ACCOUNT_ROLES = ["creator", "agency_admin", "super_admin", "brand"] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

/** Where each role lands after login, and where the proxy sends an account that opened another role's page. */
export const ROLE_HOME: Record<AccountRole, string> = {
  creator: "/creator",
  agency_admin: "/agency",
  super_admin: "/admin",
  brand: "/brand",
};

/** Pages that need an account, and the roles allowed on each (the agency can preview the creator page). */
export const PROTECTED_PAGES: { prefix: string; roles: AccountRole[] }[] = [
  { prefix: "/agency", roles: ["agency_admin", "super_admin"] },
  { prefix: "/creator", roles: ["creator", "agency_admin", "super_admin"] },
  { prefix: "/admin", roles: ["super_admin"] },
];

export const ROLE_ROUTES: Record<Role, string> = {
  agency: ROUTES.agency,
  creator: ROUTES.creator,
  brand: ROUTES.brand,
};

export const QUERY_KEYS = { agency: "agency", campaign: "campaign" } as const;

/** Last active agency (slug). Written by the topbar; read on the server to theme --brand without a flash. */
export const AGENCY_COOKIE = "hs_agency";

export function roleFromPath(pathname: string): Role | null {
  if (pathname.startsWith(ROUTES.agency)) return "agency";
  if (pathname.startsWith(ROUTES.creator)) return "creator";
  if (pathname.startsWith(ROUTES.brand) || pathname.startsWith("/pitch")) return "brand";
  return null;
}

export function appUrl(path = "") {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${path}`;
}
