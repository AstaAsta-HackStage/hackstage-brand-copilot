"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { toCampaign, toDeliverableItem, type CampaignRow, type DeliverableRow } from "@/lib/supabase/mappers";
import { REALTIME, type Campaign, type DeliverableItem } from "@/types/schema";

export type CampaignRealtimeChange =
  | { type: "campaign"; event: "INSERT" | "UPDATE"; data: Campaign }
  | { type: "deliverable"; event: "INSERT" | "UPDATE"; data: DeliverableItem }
  // A DELETE payload carries only the primary key, so there is no row to map.
  | { type: "campaign" | "deliverable"; event: "DELETE"; id: string };

/**
 * Live updates for one campaign: its own row (status changes) and its deliverables (uploads,
 * AI audit, agency and brand decisions). Returns `live: true` once both channels are subscribed.
 *
 *   const { live } = useCampaignRealtime(campaignId, (change) => { ... });
 */
export function useCampaignRealtime(
  campaignId: string | null | undefined,
  onChange: (change: CampaignRealtimeChange) => void,
): { live: boolean } {
  const emit = useEffectEvent(onChange);
  const [subscribed, setSubscribed] = useState({ campaign: false, deliverables: false });

  useEffect(() => {
    if (!campaignId) return;

    let supabase: ReturnType<typeof createBrowserSupabase>;
    try {
      supabase = createBrowserSupabase();
    } catch (err) { // slop-ok: missing public env must not crash the page; `live` stays false so the caller knows
      console.error("[realtime] Supabase browser client unavailable, live updates are off", err);
      return;
    }

    // client.channel(name) hands back an existing channel with the same name, and removeChannel is
    // async: a second component, or React's dev double-mount, would then add listeners to an
    // already-subscribed channel and throw. A per-subscription suffix keeps every channel separate.
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(-8);

    const campaignChannel = supabase
      .channel(`${REALTIME.campaign(campaignId)}:${suffix}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaigns", filter: `id=eq.${campaignId}` },
        (payload: RealtimePostgresChangesPayload<CampaignRow>) => {
          if (payload.eventType === "DELETE") {
            emit({ type: "campaign", event: "DELETE", id: payload.old.id ?? campaignId });
          } else {
            emit({ type: "campaign", event: payload.eventType, data: toCampaign(payload.new) });
          }
        },
      )
      .subscribe((status) => {
        setSubscribed((s) => ({ ...s, campaign: status === "SUBSCRIBED" }));
      });

    const deliverablesChannel = supabase
      .channel(`${REALTIME.deliverables(campaignId)}:${suffix}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliverables", filter: `campaign_id=eq.${campaignId}` },
        (payload: RealtimePostgresChangesPayload<DeliverableRow>) => {
          if (payload.eventType === "DELETE") {
            if (payload.old.id) emit({ type: "deliverable", event: "DELETE", id: payload.old.id });
          } else {
            emit({ type: "deliverable", event: payload.eventType, data: toDeliverableItem(payload.new) });
          }
        },
      )
      .subscribe((status) => {
        setSubscribed((s) => ({ ...s, deliverables: status === "SUBSCRIBED" }));
      });

    return () => {
      setSubscribed({ campaign: false, deliverables: false });
      void supabase.removeChannel(campaignChannel);
      void supabase.removeChannel(deliverablesChannel);
    };
  }, [campaignId]);

  return { live: Boolean(campaignId) && subscribed.campaign && subscribed.deliverables };
}
