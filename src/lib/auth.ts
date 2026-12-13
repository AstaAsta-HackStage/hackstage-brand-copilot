/**
 * Who is signed in, and what they may touch (owner: P2). Server only: Server Components and route handlers.
 *
 * Accounts come from scripts/create-demo-accounts.mjs. The role lives in the JWT's `app_metadata`, which
 * only the service role can write:
 *   creator       { role, agency_id, creator_id }   sees and answers its own offers, uploads its own clips
 *   agency_admin  { role, agency_id }               runs one agency
 *   super_admin   { role }                          sees every agency
 *   brand         { role, agency_id, campaign_ids }  accepts creators and clips on its own campaigns
 */
import { io } from "next/cache";
import { NextResponse } from "next/server";
import { ACCOUNT_ROLES, type AccountRole } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ApiError } from "@/types/schema";

export { ACCOUNT_ROLES, ROLE_HOME, type AccountRole } from "@/lib/routes";

export interface SessionUser {
  id: string;
  email: string;
  role: AccountRole;
  agencyId: string | null;
  creatorId: string | null;
  /** Brand accounts only: the campaigns this brand decides on. */
  campaignIds: string[];
}

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/** The signed-in account, or null. The token is verified by Supabase (`getClaims`), not just decoded. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null;
  // The Supabase client reads Date.now() when it starts and when it checks the token's expiry; in a page,
  // io() keeps those reads out of the prerender.
  await io();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;
  const { claims } = data;
  const meta = (claims.app_metadata ?? {}) as Record<string, unknown>;
  const role = ACCOUNT_ROLES.find((r) => r === meta.role);
  if (!role) return null;
  return {
    id: claims.sub,
    email: text(claims.email) ?? "",
    role,
    agencyId: text(meta.agency_id),
    creatorId: text(meta.creator_id),
    campaignIds: Array.isArray(meta.campaign_ids) ? meta.campaign_ids.filter((id): id is string => typeof id === "string") : [],
  };
}

export function canManageAgency(user: SessionUser, agencyId: string): boolean {
  return user.role === "super_admin" || (user.role === "agency_admin" && user.agencyId === agencyId);
}

/** The brand the campaign was made for, or the super admin. The agency doesn't decide for its client. */
export function canActAsBrand(user: SessionUser, campaignId: string): boolean {
  return user.role === "super_admin" || (user.role === "brand" && user.campaignIds.includes(campaignId));
}

/** The creator itself, or whoever runs the creator's agency. */
export function canActAsCreator(user: SessionUser, creatorId: string, agencyId: string): boolean {
  return (user.role === "creator" && user.creatorId === creatorId) || canManageAgency(user, agencyId);
}

/**
 * The signed-in account when it passes `allowed`; otherwise the response to return: 401 without a session,
 * 403 with the wrong account. Use it when the route also needs the account (e.g. to count per user).
 *   const access = await checkAccess((u) => canManageAgency(u, agencyId));
 *   if (access.denied) return access.denied;
 */
export async function checkAccess(
  allowed: (user: SessionUser) => boolean,
): Promise<{ user: SessionUser; denied: null } | { user: null; denied: NextResponse<ApiError> }> {
  const user = await getSessionUser();
  if (!user) {
    return { user: null, denied: NextResponse.json<ApiError>({ error: "Intră în cont ca să faci asta." }, { status: 401 }) };
  }
  if (!allowed(user)) {
    return { user: null, denied: NextResponse.json<ApiError>({ error: "Contul tău nu are acces aici." }, { status: 403 }) };
  }
  return { user, denied: null };
}

/**
 * Null when the signed-in account passes `allowed`, otherwise the 401/403 response to return.
 *   const denied = await denyUnless((u) => canManageAgency(u, agencyId));
 *   if (denied) return denied;
 */
export async function denyUnless(allowed: (user: SessionUser) => boolean): Promise<NextResponse<ApiError> | null> {
  return (await checkAccess(allowed)).denied;
}

export const isSuperAdmin = (user: SessionUser) => user.role === "super_admin";

export const requireAgencyAccess = (agencyId: string) => denyUnless((u) => canManageAgency(u, agencyId));

export const requireBrandAccess = (campaignId: string) => denyUnless((u) => canActAsBrand(u, campaignId));
export const requireCreatorOrAgency = (creatorId: string, agencyId: string) =>
  denyUnless((u) => canActAsCreator(u, creatorId, agencyId));
