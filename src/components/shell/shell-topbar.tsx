/**
 * Server wrapper for the topbar (owner: P1). Reads the hs_agency cookie at request time and hands the
 * slug to the client topbar, which server-renders the agency accent itself (no color flash).
 * No :root <style> here: this wrapper also renders on /pitch/*, where the agency must come from the
 * campaign's agency_id, never from the cookie. The topbar renders nothing on /pitch, so no accent leaks.
 * Must render inside <Suspense> (cacheComponents: only this subtree is request-time).
 */
import { cookies } from "next/headers";
import { AGENCY_COOKIE } from "@/lib/routes";
import { findAgency } from "./agency-theme";
import { Topbar } from "./topbar";

export async function ShellTopbar() {
  const agency = findAgency((await cookies()).get(AGENCY_COOKIE)?.value);
  return <Topbar cookieAgencySlug={agency?.slug} />;
}
