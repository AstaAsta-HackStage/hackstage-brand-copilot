import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canActAsCreator, getSessionUser } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { toCampaign, toCampaignCreator, type CampaignCreatorRow, type CampaignRow } from "@/lib/supabase/mappers";
import {
  OfferDecisionRequestSchema,
  type ApiError,
  type CampaignStatus,
  type OfferResponse,
  type OffersResponse,
  type OfferStatus,
} from "@/types/schema";
import { dbDeadline } from "../campaigns/db-deadline";

/** A creator can answer once the brand has approved the campaign, and only an offer it has not answered yet. */
const ANSWERABLE_CAMPAIGN: CampaignStatus[] = ["approved_by_brand", "sent_to_creators"];
const OPEN_OFFER: OfferStatus[] = ["pending", "sent"];

type OfferRow = CampaignCreatorRow & { campaigns: CampaignRow | null };

const unauthorized = () => NextResponse.json<ApiError>({ error: "Intră în cont ca să-ți vezi ofertele." }, { status: 401 });
const unauthorizedAnswer = () =>
  NextResponse.json<ApiError>({ error: "Intră în cont ca să răspunzi la ofertă." }, { status: 401 });

/**
 * The signed-in creator's offers, newest campaign first. The agency (or the super admin) can read a creator's
 * offers with `?creatorId=` to preview the creator page.
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const asked = request.nextUrl.searchParams.get("creatorId");
  const creatorId = user.role === "creator" ? user.creatorId : asked;
  if (!creatorId || !z.string().uuid().safeParse(creatorId).success) {
    return NextResponse.json<ApiError>({ error: "Alege creatorul: ?creatorId=<uuid>" }, { status: 400 });
  }

  try {
    const supabase = createAdminSupabase();
    const { data, error } = await supabase
      .from("campaign_creators")
      .select("*, campaigns(*)")
      .eq("creator_id", creatorId)
      // A creator the brand turned down never got an offer, so it doesn't show up.
      .neq("brand_status", "rejected")
      .abortSignal(dbDeadline());
    if (error) throw error;
    const rows = (data as OfferRow[]).filter((row) => row.campaigns);
    if (rows.some((row) => !canActAsCreator(user, creatorId, row.campaigns!.agency_id))) {
      return NextResponse.json<ApiError>({ error: "Contul tău nu are acces aici." }, { status: 403 });
    }
    const offers = rows
      .map((row) => ({ campaign: toCampaign(row.campaigns!), offer: toCampaignCreator(row) }))
      .sort((a, b) => b.campaign.createdAt.localeCompare(a.campaign.createdAt));
    return NextResponse.json<OffersResponse>({ offers });
  } catch (err) {
    console.error("[api/offers] failed to list offers", { creatorId, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut încărca ofertele" }, { status: 502 });
  }
}

/** The creator accepts or declines its own offer. Only the creator answers, never the agency on its behalf. */
export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedAnswer();
  if (user.role !== "creator" || !user.creatorId) {
    return NextResponse.json<ApiError>({ error: "Doar creatorul poate răspunde la ofertă." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Corpul cererii trebuie să fie JSON" }, { status: 400 });
  }
  const parsed = OfferDecisionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Răspuns invalid", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const { campaignId, decision } = parsed.data;

  try {
    const supabase = createAdminSupabase();
    const { data: current, error: readError } = await supabase
      .from("campaign_creators")
      .select("offer_status, campaigns(status)")
      .eq("campaign_id", campaignId)
      .eq("creator_id", user.creatorId)
      .neq("brand_status", "rejected")
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (readError) throw readError;
    if (!current) return NextResponse.json<ApiError>({ error: "Nu ai o ofertă în campania asta." }, { status: 404 });

    const campaignStatus = (current.campaigns as unknown as { status: CampaignStatus } | null)?.status;
    const offerStatus = current.offer_status as OfferStatus;
    if (!campaignStatus || !ANSWERABLE_CAMPAIGN.includes(campaignStatus) || !OPEN_OFFER.includes(offerStatus)) {
      return NextResponse.json<ApiError>(
        {
          error:
            offerStatus === "accepted" || offerStatus === "declined"
              ? "Ai răspuns deja la oferta asta."
              : "Oferta se poate accepta după ce brandul aprobă campania.",
          details: { campaignStatus, offerStatus },
        },
        { status: 409 },
      );
    }

    // Matching on the open statuses too means a double click can't answer twice.
    const { data: updated, error: updateError } = await supabase
      .from("campaign_creators")
      .update({ offer_status: decision })
      .eq("campaign_id", campaignId)
      .eq("creator_id", user.creatorId)
      .in("offer_status", OPEN_OFFER)
      .select("*")
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json<ApiError>({ error: "Ai răspuns deja la oferta asta." }, { status: 409 });
    }
    return NextResponse.json<OfferResponse>({ offer: toCampaignCreator(updated as CampaignCreatorRow) });
  } catch (err) {
    console.error("[api/offers] failed to answer offer", { campaignId, decision, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut salva răspunsul" }, { status: 502 });
  }
}
