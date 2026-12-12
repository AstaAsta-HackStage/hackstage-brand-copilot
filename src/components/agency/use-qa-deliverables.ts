"use client";
/**
 * A3 · Live deliverables for the Agency QA Gate.
 * Interim P4 hook: reads + subscribes to `deliverables` via Supabase Realtime directly.
 * Swap for P2's `useCampaignRealtime` (src/lib/realtime.ts) once it lands.
 * Writes go through PATCH /api/deliverables (P2); the UI updates optimistically.
 */
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { type DeliverableRow, toDeliverableItem } from "@/lib/supabase/mappers";
import { REALTIME, type DeliverableItem, type DeliverableStatus, type UpdateDeliverableRequest } from "@/types/schema";

const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

function upsert(list: DeliverableItem[], item: DeliverableItem) {
  const i = list.findIndex((d) => d.id === item.id);
  if (i === -1) return [item, ...list];
  const next = [...list];
  next[i] = item;
  return next;
}

export function useQaDeliverables(campaignId: string, initial: DeliverableItem[]) {
  const [items, setItems] = useState(initial);
  const [live, setLive] = useState(false);
  const [freshIds, setFreshIds] = useState<string[]>([]);

  useEffect(() => {
    if (!hasSupabase) return;
    const supabase = createBrowserSupabase();
    let cancelled = false;

    supabase
      .from("deliverables")
      .select("*")
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled || error || !data || data.length === 0) return;
        setItems((data as DeliverableRow[]).map(toDeliverableItem));
      });

    const channel = supabase
      .channel(REALTIME.deliverables(campaignId))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliverables", filter: `campaign_id=eq.${campaignId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const id = (payload.old as Partial<DeliverableRow>).id;
            setItems((list) => list.filter((d) => d.id !== id));
            return;
          }
          const item = toDeliverableItem(payload.new as DeliverableRow);
          setItems((list) => upsert(list, item));
          if (payload.eventType === "INSERT") setFreshIds((ids) => [...ids, item.id]);
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [campaignId]);

  /** Optimistic status change; returns false when the API rejected it (local state is kept for the demo). */
  async function setStatus(id: string, status: DeliverableStatus): Promise<boolean> {
    setItems((list) => list.map((d) => (d.id === id ? { ...d, status } : d)));
    try {
      const res = await fetch("/api/deliverables", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status } satisfies UpdateDeliverableRequest),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  return { items, live, freshIds, setStatus };
}
