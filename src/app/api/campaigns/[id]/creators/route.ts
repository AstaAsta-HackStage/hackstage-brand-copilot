import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireBrandAccess } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { isMissingBrandStatus } from "@/lib/supabase/brand-status";
import { CREATOR_SELECT, toCampaignCreator, type CampaignCreatorRow } from "@/lib/supabase/mappers";
import {
  BrandCreatorDecisionRequestSchema,
  type ApiError,
  type BrandCreatorDecisionResponse,
  type CampaignStatus,
} from "@/types/schema";
import { dbDeadline } from "../../db-deadline";

const UuidSchema = z.string().uuid();

/**
 * PATCH /api/campaigns/[id]/creators — the brand accepts or rejects one proposed creator, on the pitch, while the
 * campaign waits for it (sent_to_brand). It can change its mind until it approves the campaign; then only the
 * approved creators get the offer.
 */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/creators">) {
  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json<ApiError>({ error: "Id de campanie invalid" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Corpul cererii trebuie să fie JSON" }, { status: 400 });
  }
  const parsed = BrandCreatorDecisionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Decizie invalidă", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const { creatorId, decision } = parsed.data;

  const denied = await requireBrandAccess(id);
  if (denied) return denied;

  try {
    const supabase = createAdminSupabase();
    const { data: campaign, error: campaignError } = await supabase
      .from("campaigns")
      .select("status")
      .eq("id", id)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (campaignError) throw campaignError;
    if (!campaign) return NextResponse.json<ApiError>({ error: "Campania nu există" }, { status: 404 });
    if ((campaign.status as CampaignStatus) !== "sent_to_brand") {
      return NextResponse.json<ApiError>(
        {
          error: "Creatorii se aleg cât timp campania așteaptă aprobarea brandului.",
          details: { status: campaign.status },
        },
        { status: 409 },
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("campaign_creators")
      .update({ brand_status: decision })
      .eq("campaign_id", id)
      .eq("creator_id", creatorId)
      .select(`*, creators(${CREATOR_SELECT})`)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (isMissingBrandStatus(updateError)) {
      return NextResponse.json<ApiError>(
        { error: "Alegerea pe fiecare creator pornește după actualizarea bazei de date. Până atunci, aprobă campania întreagă." },
        { status: 503 },
      );
    }
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json<ApiError>({ error: "Creatorul nu e propus în campania asta." }, { status: 404 });
    }
    return NextResponse.json<BrandCreatorDecisionResponse>({ creator: toCampaignCreator(updated as CampaignCreatorRow) });
  } catch (err) {
    console.error("[api/campaigns/:id/creators] failed to save the brand's decision", { id, creatorId, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut salva decizia" }, { status: 502 });
  }
}
