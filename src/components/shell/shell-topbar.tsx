/**
 * Server wrapper for the topbar (owner: P1). Reads the hs_agency cookie at request time so the
 * agency accent is in the streamed HTML (no color flash), and hands the slug to the client topbar.
 * Must render inside <Suspense> (cacheComponents: only this subtree is request-time).
 */
import { cookies } from "next/headers";
import { AGENCY_COOKIE } from "@/lib/routes";
import { agencyThemeCss, findAgency } from "./agency-theme";
import { Topbar } from "./topbar";

export async function ShellTopbar() {
  const agency = findAgency((await cookies()).get(AGENCY_COOKIE)?.value);
  return (
    <>
      {agency && <style>{agencyThemeCss(agency)}</style>}
      <Topbar cookieAgencySlug={agency?.slug} />
    </>
  );
}
