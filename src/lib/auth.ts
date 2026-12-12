/**
 * Who is signed in, and what they may touch (owner: P2). Server only: Server Components and route handlers.
 *
 * Accounts come from scripts/create-demo-accounts.mjs. The role lives in the JWT's `app_metadata`, which
 * only the service role can write:
 *   creator       { role, agency_id, creator_id }   sees and answers its own offers, uploads its own clips
 *   agency_admin  { role, agency_id }               runs one agency
 *   super_admin   { role }                          sees every agency
 */
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ApiError } from "@/types/schema";

export const ACCOUNT_ROLES = ["creator", "agency_admin", "super_admin"] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export interface SessionUser {
  id: string;
  email: string;
  role: AccountRole;
  agencyId: string | null;
  creatorId: string | null;
}

/** Where each role lands after login, and where the proxy sends a role that opened another role's page. */
export const ROLE_HOME: Record<AccountRole, string> = {
  creator: "/creator",
  agency_admin: "/agency",
  super_admin: "/admin",
};

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/** The signed-in account, or null. The token is verified by Supabase (`getClaims`), not just decoded. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null;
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
  };
}

export function canManageAgency(user: SessionUser, agencyId: string): boolean {
  return user.role === "super_admin" || (user.role === "agency_admin" && user.agencyId === agencyId);
}

/** The creator itself, or whoever runs the creator's agency. */
export function canActAsCreator(user: SessionUser, creatorId: string, agencyId: string): boolean {
  return (user.role === "creator" && user.creatorId === creatorId) || canManageAgency(user, agencyId);
}

/**
 * Null when the signed-in account passes `allowed`; otherwise the response to return: 401 without a session,
 * 403 with the wrong account.
 *   const denied = await denyUnless((u) => canManageAgency(u, agencyId));
 *   if (denied) return denied;
 */
export async function denyUnless(allowed: (user: SessionUser) => boolean): Promise<NextResponse<ApiError> | null> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json<ApiError>({ error: "Intră în cont ca să faci asta." }, { status: 401 });
  }
  if (!allowed(user)) {
    return NextResponse.json<ApiError>({ error: "Contul tău nu are acces aici." }, { status: 403 });
  }
  return null;
}

export const requireAgencyAccess = (agencyId: string) => denyUnless((u) => canManageAgency(u, agencyId));

export const requireCreatorOrAgency = (creatorId: string, agencyId: string) =>
  denyUnless((u) => canActAsCreator(u, creatorId, agencyId));
