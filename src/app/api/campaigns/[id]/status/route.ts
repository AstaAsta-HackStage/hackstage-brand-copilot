import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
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

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/campaigns/[id]/status">) {
  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json<ApiError>({ error: "Invalid campaign id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = UpdateCampaignStatusRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ApiError>(
      { error: "Invalid status", details: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const next = parsed.data.status;

  try {
    const supabase = createAdminSupabase();
    const { data: current, error: readError } = await supabase
      .from("campaigns")
      .select("status")
      .eq("id", id)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (readError) throw readError;
    if (!current) {
      return NextResponse.json<ApiError>({ error: "Campaign not found" }, { status: 404 });
    }

    // campaigns.status has a CHECK constraint on the same values, so the cast is safe.
    const from = current.status as CampaignStatus;
    if (!CAMPAIGN_TRANSITIONS[from].includes(next)) {
      return NextResponse.json<ApiError>(
        { error: `Cannot move from ${from} to ${next}`, details: { allowed: CAMPAIGN_TRANSITIONS[from] } },
        { status: 409 },
      );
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
        { error: "Campaign status changed meanwhile, reload and try again" },
        { status: 409 },
      );
    }

    return NextResponse.json<CampaignResponse>({ campaign: toCampaign(updated as CampaignRow) });
  } catch (err) {
    console.error("[api/campaigns/:id/status] failed to update status", { id, next, err });
    return NextResponse.json<ApiError>({ error: "Could not update campaign status" }, { status: 502 });
  }
}
