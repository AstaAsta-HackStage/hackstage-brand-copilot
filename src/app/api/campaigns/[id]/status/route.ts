import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAgencyAccess } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { toCampaign, type CampaignRow } from "@/lib/supabase/mappers";
import {
  CAMPAIGN_TRANSITIONS,
  UpdateCampaignStatusRequestSchema,
  type ApiError,
  type CampaignResponse,
  type CampaignStatus,
} from "@/types/schema";
import { dbDeadline } from "../../db-deadline";

const UuidSchema = z.string().uuid();

// Moves made from the public pitch, without an account: the brand approves or sends the campaign back, and the
// pitch footer (P5) then sends the approved campaign to the creators. Every other move needs the agency.
const BRAND_MOVES = new Set(["sent_to_brand>approved_by_brand", "sent_to_brand>draft", "approved_by_brand>sent_to_creators"]);

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/status">) {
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
  const parsed = UpdateCampaignStatusRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Status invalid", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const next = parsed.data.status;

  try {
    const supabase = createAdminSupabase();
    const { data: current, error: readError } = await supabase
      .from("campaigns")
      .select("status, agency_id")
      .eq("id", id)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (readError) throw readError;
    if (!current) {
      return NextResponse.json<ApiError>({ error: "Campania nu există" }, { status: 404 });
    }

    // campaigns.status has a CHECK constraint on the same values, so the cast is safe.
    const from = current.status as CampaignStatus;
    if (!CAMPAIGN_TRANSITIONS[from].includes(next)) {
      return NextResponse.json<ApiError>(
        {
          error: `Campania nu poate face pasul ăsta acum. Reîncarcă pagina ca să vezi statusul actual.`,
          details: { from, to: next, allowed: CAMPAIGN_TRANSITIONS[from] },
        },
        { status: 409 },
      );
    }

    if (!BRAND_MOVES.has(`${from}>${next}`)) {
      const denied = await requireAgencyAccess(current.agency_id);
      if (denied) return denied;
    }

    // Matching on the old status too means two people clicking at once can't both win.
    const { data: updated, error: updateError } = await supabase
      .from("campaigns")
      .update({ status: next })
      .eq("id", id)
      .eq("status", from)
      .select("*")
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json<ApiError>(
        { error: "Statusul campaniei s-a schimbat între timp. Reîncarcă pagina și încearcă din nou." },
        { status: 409 },
      );
    }

    if (next === "sent_to_creators") {
      // The creators can answer from now on: their offers move from pending to sent.
      const { error: offersError } = await supabase
        .from("campaign_creators")
        .update({ offer_status: "sent" })
        .eq("campaign_id", id)
        .eq("offer_status", "pending")
        .abortSignal(dbDeadline());
      if (offersError) console.error("[api/campaigns/:id/status] offers stayed pending", { id, offersError });
    }

    return NextResponse.json<CampaignResponse>({ campaign: toCampaign(updated as CampaignRow) });
  } catch (err) {
    console.error("[api/campaigns/:id/status] failed to update status", { id, next, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut actualiza statusul campaniei" }, { status: 502 });
  }
}
