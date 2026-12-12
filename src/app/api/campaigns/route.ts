import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AGENCY_COOKIE } from "@/lib/routes";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { fromCreateCampaignRequest, toCampaign, type CampaignRow } from "@/lib/supabase/mappers";
import { resolveAgencyId } from "@/lib/supabase/tenant";
import {
  CreateCampaignRequestSchema,
  type ApiError,
  type CampaignResponse,
  type CampaignsResponse,
} from "@/types/schema";

const AgencyQuerySchema = z.object({ agencyId: z.string().uuid() });

const PG_UNIQUE_VIOLATION = "23505";
const PG_FOREIGN_KEY_VIOLATION = "23503";

export async function GET(request: NextRequest) {
  // Without agencyId, use the agency picked in the topbar (hs_agency cookie), then Wave. A wrong explicit id still fails.
  const parsed = AgencyQuerySchema.safeParse({
    agencyId:
      request.nextUrl.searchParams.get("agencyId") ||
      resolveAgencyId(request.cookies.get(AGENCY_COOKIE)?.value),
  });
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Invalid query", details: z.flattenError(parsed.error).fieldErrors },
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
      .limit(100);
    if (error) throw error;

    const campaigns = (data as CampaignRow[]).map(toCampaign);
    return NextResponse.json<CampaignsResponse>({ campaigns });
  } catch (err) {
    console.error("[api/campaigns] failed to list campaigns", { agencyId, err });
    return NextResponse.json<ApiError>({ error: "Could not load campaigns" }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = CreateCampaignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Invalid campaign", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const req = parsed.data;

  try {
    const supabase = createAdminSupabase();
    // pitch_slug is unique; a random suffix makes a clash unlikely, so retry a couple of times instead of locking.
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase
        .from("campaigns")
        .insert({ ...fromCreateCampaignRequest(req), pitch_slug: pitchSlug(req.brandName) })
        .select("*")
        .single();

      if (error?.code === PG_UNIQUE_VIOLATION) continue;
      if (error?.code === PG_FOREIGN_KEY_VIOLATION) {
        return NextResponse.json<ApiError>({ error: "Unknown agency" }, { status: 400 });
      }
      if (error) throw error;

      return NextResponse.json<CampaignResponse>({ campaign: toCampaign(data as CampaignRow) }, { status: 201 });
    }
    throw new Error("pitch_slug collided 3 times");
  } catch (err) {
    console.error("[api/campaigns] failed to create campaign", { agencyId: req.agencyId, err });
    return NextResponse.json<ApiError>({ error: "Could not create campaign" }, { status: 502 });
  }
}

/** "Lumina Skin" → "lumina-skin-4f9a2c" */
function pitchSlug(brandName: string): string {
  const base = brandName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomUUID().slice(0, 6);
  return base ? `${base}-${suffix}` : `campaign-${suffix}`;
}
