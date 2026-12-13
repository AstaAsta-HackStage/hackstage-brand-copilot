import { NextResponse } from "next/server";
import { denyUnless, isSuperAdmin } from "@/lib/auth";
import { ACCOUNT_ROLES, type AccountRole } from "@/lib/routes";
import { createAdminSupabase } from "@/lib/supabase/admin";
import type { AdminAccount, AdminAccountsResponse, ApiError } from "@/types/schema";
import { dbDeadline } from "../../campaigns/db-deadline";

const ROLE_ORDER: Record<AccountRole, number> = { super_admin: 0, agency_admin: 1, brand: 2, creator: 3 };

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/** Every account with a role, super admin first, then agency admins, brands, creators; for the super admin only. */
export async function GET() {
  const denied = await denyUnless(isSuperAdmin);
  if (denied) return denied;

  try {
    const supabase = createAdminSupabase();
    const [users, agencies, creators] = await Promise.all([
      supabase.auth.admin.listUsers({ perPage: 1000 }),
      supabase.from("agencies").select("id, name").abortSignal(dbDeadline()),
      supabase.from("creators").select("id, handle").abortSignal(dbDeadline()),
    ]);
    if (users.error) throw users.error;
    if (agencies.error) throw agencies.error;
    if (creators.error) throw creators.error;
    const agencyName = new Map(agencies.data.map((a) => [a.id as string, a.name as string]));
    const creatorHandle = new Map(creators.data.map((c) => [c.id as string, c.handle as string]));

    const accounts = users.data.users.flatMap((u): AdminAccount[] => {
      const meta = u.app_metadata as Record<string, unknown>;
      const role = ACCOUNT_ROLES.find((r) => r === meta.role);
      if (!role) return [];
      const agencyId = text(meta.agency_id);
      const creatorId = text(meta.creator_id);
      return [
        {
          id: u.id,
          email: u.email ?? "",
          role,
          agencyId,
          agencyName: agencyId ? (agencyName.get(agencyId) ?? null) : null,
          creatorId,
          creatorHandle: creatorId ? (creatorHandle.get(creatorId) ?? null) : null,
          lastSignInAt: u.last_sign_in_at ?? null,
        },
      ];
    });
    accounts.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.email.localeCompare(b.email));
    return NextResponse.json<AdminAccountsResponse>({ accounts });
  } catch (err) {
    console.error("[api/admin/accounts] failed to list accounts", { err });
    return NextResponse.json<ApiError>({ error: "Nu am putut încărca conturile" }, { status: 502 });
  }
}
