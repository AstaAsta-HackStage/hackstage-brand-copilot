/**
 * Server wrapper for the topbar (owner: P5 since Dec 13, ex-P1). Reads the hs_agency cookie and
 * verified Supabase session at request time and hands them to the client topbar.
 * No :root <style> here: this wrapper also renders on /pitch/*, where the agency must come from the
 * campaign's agency_id, never from the cookie. The topbar renders nothing on /pitch, so no accent leaks.
 * Must render inside <Suspense> (cacheComponents: only this subtree is request-time).
 */
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { MOCK_AGENCIES } from "@/lib/mock-data";
import { isPresenterToken, PRESENTER_COOKIE } from "@/lib/presenter";
import { AGENCY_COOKIE } from "@/lib/routes";
import { findAgency } from "./agency-theme";
import { Topbar } from "./topbar";

export async function ShellTopbar() {
  await connection();
  const [jar, user] = await Promise.all([cookies(), getSessionUser()]);
  const sessionAgency =
    user && user.role !== "super_admin" && user.agencyId
      ? MOCK_AGENCIES.find((a) => a.id === user.agencyId)
      : undefined;
  const agency = sessionAgency ?? findAgency(jar.get(AGENCY_COOKIE)?.value);
  const presenter =
    isPresenterToken(jar.get(PRESENTER_COOKIE)?.value) || user?.role === "super_admin";

  return (
    <Topbar
      cookieAgencySlug={agency?.slug}
      presenter={presenter}
      sessionUser={
        user
          ? {
              email: user.email,
              role: user.role,
              agencyId: user.agencyId,
            }
          : null
      }
    />
  );
}
