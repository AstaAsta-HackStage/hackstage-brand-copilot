/**
 * Server wrapper for the topbar (owner: P1). Reads the hs_agency cookie at request time and hands the
 * slug to the client topbar, which server-renders the agency accent itself (no color flash).
 * No :root <style> here: this wrapper also renders on /pitch/*, where the agency must come from the
 * campaign's agency_id, never from the cookie. The topbar renders nothing on /pitch, so no accent leaks.
 * Also verifies the httpOnly hs_presenter cookie here (server-only HMAC check) so the reset dot is
 * rendered only on the unlocked stage laptop.
 * Must render inside <Suspense> (cacheComponents: only this subtree is request-time).
 */
import { cookies } from "next/headers";
import { isPresenterToken, PRESENTER_COOKIE } from "@/lib/presenter";
import { AGENCY_COOKIE } from "@/lib/routes";
import { findAgency } from "./agency-theme";
import { Topbar } from "./topbar";

export async function ShellTopbar() {
  const jar = await cookies();
  const agency = findAgency(jar.get(AGENCY_COOKIE)?.value);
  return <Topbar cookieAgencySlug={agency?.slug} presenter={isPresenterToken(jar.get(PRESENTER_COOKIE)?.value)} />;
}
