/**
 * Route map (owner: P1 shell). The Role Switcher links here.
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
  pitch: (slug: string) => `/pitch/${slug}`,
} as const;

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
