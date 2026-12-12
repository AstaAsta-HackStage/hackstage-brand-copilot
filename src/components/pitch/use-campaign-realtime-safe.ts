"use client";

import { useEffect } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { REALTIME } from "@/types/schema";

/**
 * Safe Supabase Realtime listener for P5 views.
 * Never throws when NEXT_PUBLIC_SUPABASE_* env vars are absent in offline/preview builds.
 */
export function useCampaignRealtimeSafe(
  campaignId: string | undefined,
  onSyncNeeded: () => void,
) {
  useEffect(() => {
    if (!campaignId) return;
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    try {
      const supabase = createBrowserSupabase();
      const channel = supabase
        .channel(`${REALTIME.deliverables(campaignId)}:p5`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "deliverables",
            filter: `campaign_id=eq.${campaignId}`,
          },
          () => onSyncNeeded(),
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "campaigns",
            filter: `id=eq.${campaignId}`,
          },
          () => onSyncNeeded(),
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch {
      return;
    }
  }, [campaignId, onSyncNeeded]);
}
