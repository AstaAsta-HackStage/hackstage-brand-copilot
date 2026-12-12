/**
 * White-label agency theme helpers (owner: P1). Safe to import from server AND client modules.
 * Precedence for the active agency: ?agency=<slug>  >  hs_agency cookie  >  Wave Talent Lab.
 * Exception: /pitch/* always uses the campaign's own agency_id (the brand sees the agency that made the pitch).
 */
import { MOCK_AGENCIES } from "@/lib/mock-data";
import { AGENCY_COOKIE } from "@/lib/routes";
import type { AgencyTenant } from "@/types/schema";

const HEX_RE = /^#[0-9a-f]{3,8}$/i;

export function findAgency(slug?: string | null): AgencyTenant | undefined {
  return slug ? MOCK_AGENCIES.find((a) => a.slug === slug) : undefined;
}

/** CSS for :root — `--brand` (Tailwind `bg-brand`/`text-brand`) and `--agency-accent` (DESIGN.md). */
export function agencyThemeCss(agency: AgencyTenant): string {
  const color = HEX_RE.test(agency.primaryColor) ? agency.primaryColor : MOCK_AGENCIES[0].primaryColor;
  return `:root{--brand:${color};--agency-accent:${color}}`;
}

/** Client only: remember the active agency for 30 days. */
export function writeAgencyCookie(slug: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${AGENCY_COOKIE}=${encodeURIComponent(slug)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
}

export function readAgencyCookieClient(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${AGENCY_COOKIE}=`));
  return hit ? decodeURIComponent(hit.slice(AGENCY_COOKIE.length + 1)) : undefined;
}
