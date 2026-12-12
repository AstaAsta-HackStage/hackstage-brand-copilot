/**
 * Which agency a P4 page shows (server only).
 *   - agency_admin and creator accounts: always their own agency (from the session, never the cookie);
 *   - super_admin and no session: ?agency > hs_agency cookie > Wave, as before the login.
 */
import { cookies } from "next/headers";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { MOCK_AGENCIES, getAgency } from "@/lib/mock-data";
import { AGENCY_COOKIE } from "@/lib/routes";
import type { AgencyTenant } from "@/types/schema";

export async function resolveActiveAgency(agencyParam?: string): Promise<{ agency: AgencyTenant; user: SessionUser | null }> {
  const user = await getSessionUser();
  if (user && user.role !== "super_admin" && user.agencyId) {
    const own = MOCK_AGENCIES.find((a) => a.id === user.agencyId);
    if (own) return { agency: own, user };
  }
  const slug = agencyParam ?? (await cookies()).get(AGENCY_COOKIE)?.value;
  return { agency: (slug && getAgency(slug)) || MOCK_AGENCIES[0], user };
}
