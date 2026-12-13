import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canActAsBrand, canManageAgency, denyUnless, requireAgencyAccess, requireBrandAccess } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { isMissingBrandStatus } from "@/lib/supabase/brand-status";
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

// The brand's account approves the campaign or sends it back from the pitch. Sending the approved campaign to the
// creators is done by the pitch footer (P5) or by the agency. Every other move needs the agency.
const BRAND_MOVES = new Set(["sent_to_brand>approved_by_brand", "sent_to_brand>draft"]);
const SEND_MOVE = "approved_by_brand>sent_to_creators";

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

    const move = `${from}>${next}`;
    const denied = BRAND_MOVES.has(move)
      ? await requireBrandAccess(id)
      : move === SEND_MOVE
        ? await denyUnless((u) => canActAsBrand(u, id) || canManageAgency(u, current.agency_id))
        : await requireAgencyAccess(current.agency_id);
    if (denied) return denied;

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

    if (next === "approved_by_brand") {
      // Approving the campaign approves every creator the brand didn't decide on one by one.
      const { error: creatorsError } = await supabase
        .from("campaign_creators")
        .update({ brand_status: "approved" })
        .eq("campaign_id", id)
        .eq("brand_status", "pending")
        .abortSignal(dbDeadline());
      if (creatorsError && !isMissingBrandStatus(creatorsError)) {
        console.error("[api/campaigns/:id/status] creators stayed pending", { id, creatorsError });
      }
    }

    if (next === "sent_to_creators") {
      // Only the creators the brand approved get the offer; it moves from pending to sent. Without the
      // brand_status column the brand approved the whole campaign, so every pending offer goes out.
      const sendOffers = (onlyApproved: boolean) => {
        const query = supabase
          .from("campaign_creators")
          .update({ offer_status: "sent" })
          .eq("campaign_id", id)
          .eq("offer_status", "pending");
        return (onlyApproved ? query.eq("brand_status", "approved") : query).abortSignal(dbDeadline());
      };
      let { error: offersError } = await sendOffers(true);
      if (isMissingBrandStatus(offersError)) ({ error: offersError } = await sendOffers(false));
      if (offersError) console.error("[api/campaigns/:id/status] offers stayed pending", { id, offersError });
    }

    return NextResponse.json<CampaignResponse>({ campaign: toCampaign(updated as CampaignRow) });
  } catch (err) {
    console.error("[api/campaigns/:id/status] failed to update status", { id, next, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut actualiza statusul campaniei" }, { status: 502 });
  }
}
