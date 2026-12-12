import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AGENCY_COOKIE } from "@/lib/routes";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { CREATOR_SELECT, toCreatorProfile, type CreatorRow } from "@/lib/supabase/mappers";
import { resolveAgencyId } from "@/lib/supabase/tenant";
import { CreatorsQuerySchema, type ApiError, type CreatorsResponse } from "@/types/schema";
import { dbDeadline } from "../campaigns/db-deadline";

export async function GET(request: NextRequest) {
  // Forms often send `niche=` for "any"; treat empty params as absent instead of rejecting them.
  const params = Object.fromEntries(
    [...request.nextUrl.searchParams].filter(([, value]) => value !== ""),
  );
  // Without agencyId, use the agency picked in the topbar (hs_agency cookie), then Wave. A wrong explicit id still fails.
  params.agencyId ??= resolveAgencyId(request.cookies.get(AGENCY_COOKIE)?.value);
  const parsed = CreatorsQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Parametri invalizi", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const { agencyId, niche, maxRateEur } = parsed.data;

  try {
    let query = createAdminSupabase()
      .from("creators")
      .select(CREATOR_SELECT)
      .eq("agency_id", agencyId)
      .order("followers", { ascending: false })
      .limit(200);
    if (niche) query = query.eq("niche", niche);
    if (maxRateEur !== undefined) query = query.lte("rate_eur", maxRateEur);

    const { data, error } = await query.abortSignal(dbDeadline());
    if (error) throw error;

    const creators = (data as CreatorRow[]).map(toCreatorProfile);
    return NextResponse.json<CreatorsResponse>({ creators });
  } catch (err) {
    console.error("[api/creators] failed to load creators", { agencyId, niche, maxRateEur, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut încărca creatorii" }, { status: 502 });
  }
}
