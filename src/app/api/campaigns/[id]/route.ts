import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminSupabase } from "@/lib/supabase/admin";
import {
  CREATOR_SELECT,
  toCampaign,
  toCampaignCreator,
  toDeliverableItem,
  type CampaignCreatorRow,
  type CampaignRow,
  type DeliverableRow,
} from "@/lib/supabase/mappers";
import type { ApiError, CampaignDetailResponse } from "@/types/schema";
import { dbDeadline } from "../db-deadline";

const UuidSchema = z.string().uuid();

/**
 * GET /api/campaigns/:id, or by pitch slug for the brand microsite:
 * /api/campaigns/:slug or /api/campaigns/_?slug=:slug.
 * A uuid is always an id, also in ?slug=, because pitch links may carry either.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]">) {
  const { id } = await ctx.params;
  const key = request.nextUrl.searchParams.get("slug") || id;
  const byId = UuidSchema.safeParse(key).success;

  try {
    const supabase = createAdminSupabase();
    const campaignQuery = supabase.from("campaigns").select("*");
    const { data: campaignRow, error } = await campaignQuery
      .eq(byId ? "id" : "pitch_slug", key)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (error) throw error;
    if (!campaignRow) {
      return NextResponse.json<ApiError>({ error: "Campania nu există" }, { status: 404 });
    }

    const campaign = toCampaign(campaignRow as CampaignRow);
    const [creatorsRes, deliverablesRes] = await Promise.all([
      supabase
        .from("campaign_creators")
        .select(`*, creators(${CREATOR_SELECT})`)
        .eq("campaign_id", campaign.id)
        .order("created_at", { ascending: true })
        .abortSignal(dbDeadline()),
      supabase
        .from("deliverables")
        .select("*")
        .eq("campaign_id", campaign.id)
        .order("created_at", { ascending: false })
        .limit(100)
        .abortSignal(dbDeadline()),
    ]);
    if (creatorsRes.error) throw creatorsRes.error;
    if (deliverablesRes.error) throw deliverablesRes.error;

    return NextResponse.json<CampaignDetailResponse>({
      campaign: {
        ...campaign,
        creators: (creatorsRes.data as CampaignCreatorRow[]).map((row) => toCampaignCreator(row)),
        deliverables: (deliverablesRes.data as DeliverableRow[]).map(toDeliverableItem),
      },
    });
  } catch (err) {
    console.error("[api/campaigns/:id] failed to load campaign", { key, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut încărca campania" }, { status: 502 });
  }
}
