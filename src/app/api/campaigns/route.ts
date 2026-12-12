import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAgencyAccess } from "@/lib/auth";
import { AGENCY_COOKIE } from "@/lib/routes";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { toCampaign, type CampaignRow } from "@/lib/supabase/mappers";
import { resolveAgencyId } from "@/lib/supabase/tenant";
import {
  CreateCampaignRequestSchema,
  type ApiError,
  type CampaignResponse,
  type CampaignsResponse,
} from "@/types/schema";
import { createCampaign, UnknownAgencyError } from "./create-campaign";
import { dbDeadline } from "./db-deadline";

const AgencyQuerySchema = z.object({ agencyId: z.string().uuid() });

export async function GET(request: NextRequest) {
  // Without agencyId, use the agency picked in the topbar (hs_agency cookie), then Wave. A wrong explicit id still fails.
  const parsed = AgencyQuerySchema.safeParse({
    agencyId:
      request.nextUrl.searchParams.get("agencyId") ||
      resolveAgencyId(request.cookies.get(AGENCY_COOKIE)?.value),
  });
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Parametri invalizi", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const { agencyId } = parsed.data;

  try {
    const { data, error } = await createAdminSupabase()
      .from("campaigns")
      .select("*")
      .eq("agency_id", agencyId)
      .order("created_at", { ascending: false })
      .limit(100)
      .abortSignal(dbDeadline());
    if (error) throw error;

    const campaigns = (data as CampaignRow[]).map(toCampaign);
    return NextResponse.json<CampaignsResponse>({ campaigns });
  } catch (err) {
    console.error("[api/campaigns] failed to list campaigns", { agencyId, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut încărca campaniile" }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Corpul cererii trebuie să fie JSON" }, { status: 400 });
  }
  const parsed = CreateCampaignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Datele campaniei sunt invalide", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const req = parsed.data;
  const denied = await requireAgencyAccess(req.agencyId);
  if (denied) return denied;

  try {
    const campaign = await createCampaign(req);
    return NextResponse.json<CampaignResponse>({ campaign }, { status: 201 });
  } catch (err) {
    if (err instanceof UnknownAgencyError) {
      return NextResponse.json<ApiError>({ error: "Agenția nu există" }, { status: 400 });
    }
    console.error("[api/campaigns] failed to create campaign", { agencyId: req.agencyId, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut crea campania" }, { status: 502 });
  }
}
