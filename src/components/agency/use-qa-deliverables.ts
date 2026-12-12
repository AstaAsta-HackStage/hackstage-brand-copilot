"use client";
/**
 * A3 · Live deliverables for the Agency QA Gate, on top of P2's `useCampaignRealtime` (src/lib/realtime.ts).
 * Starts from the server-loaded list; uploads, AI audits and brand decisions stream in live.
 * Writes go through PATCH /api/deliverables (P2): optimistic, rolled back if the API refuses.
 */
import { useState } from "react";
import { useCampaignRealtime } from "@/lib/realtime";
import type { Campaign, DeliverableItem, DeliverableStatus, UpdateDeliverableRequest } from "@/types/schema";

function upsert(list: DeliverableItem[], item: DeliverableItem) {
  const i = list.findIndex((d) => d.id === item.id);
  if (i === -1) return [item, ...list];
  const next = [...list];
  next[i] = item;
  return next;
}

export function useQaDeliverables(campaignId: string, initial: DeliverableItem[], onCampaign?: (campaign: Campaign) => void) {
  const [items, setItems] = useState(initial);
  const [freshIds, setFreshIds] = useState<string[]>([]);

  const { live } = useCampaignRealtime(campaignId, (change) => {
    if (change.type === "campaign") {
      if (change.event !== "DELETE") onCampaign?.(change.data);
      return;
    }
    if (change.event === "DELETE") {
      setItems((list) => list.filter((d) => d.id !== change.id));
      return;
    }
    setItems((list) => upsert(list, change.data));
    if (change.event === "INSERT") setFreshIds((ids) => [...ids, change.data.id]);
  });

  /** Optimistic status change; returns false (and restores the old status) when the API refuses it. */
  async function setStatus(id: string, status: DeliverableStatus): Promise<boolean> {
    const before = items.find((d) => d.id === id)?.status;
    setItems((list) => list.map((d) => (d.id === id ? { ...d, status } : d)));
    let ok = false;
    try {
      const res = await fetch("/api/deliverables", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status } satisfies UpdateDeliverableRequest),
      });
      ok = res.ok;
    } catch {
      ok = false;
    }
    if (!ok && before) setItems((list) => list.map((d) => (d.id === id ? { ...d, status: before } : d)));
    return ok;
  }

  return { items, live, freshIds, setStatus };
}
