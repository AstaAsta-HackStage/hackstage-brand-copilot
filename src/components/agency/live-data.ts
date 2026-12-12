/**
 * P4 · Server-side loaders for the agency and creator pages.
 * Reads the live Supabase DB (anon read, same queries as P2's GET /api/campaigns routes) and falls back
 * to mock-data.ts when Supabase is unreachable or the row is missing, so the demo never shows an empty page.
 * Server Components only (uses request cookies via createServerSupabase).
 */
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { getCampaign, getCampaignsByAgency } from "@/lib/mock-data";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  CREATOR_SELECT,
  toCampaign,
  toCampaignCreator,
  toDeliverableItem,
  type CampaignCreatorRow,
  type CampaignRow,
  type DeliverableRow,
} from "@/lib/supabase/mappers";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Campaign, CampaignDetail } from "@/types/schema";

export type DataSource = "live" | "mock";

const byNewest = (a: Campaign, b: Campaign) => b.createdAt.localeCompare(a.createdAt);

export async function loadCampaigns(agencyId: string): Promise<{ campaigns: Campaign[]; source: DataSource }> {
  // request-time data: never start the Supabase fetch while Next prerenders (it would be aborted and logged)
  await connection();
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabase();
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .eq("agency_id", agencyId)
        .order("created_at", { ascending: false })
        .limit(100); // "Campanii recente" pages through them 4 at a time
      if (error) throw error;
      return { campaigns: (data as CampaignRow[]).map(toCampaign), source: "live" };
    } catch (err) {
      // let Next's own control-flow errors through (e.g. "fetch() rejects when the prerender is complete")
      unstable_rethrow(err);
      console.warn("[p4/live-data] campaigns fell back to mock:", err instanceof Error ? err.message : JSON.stringify(err));
    }
  }
  return { campaigns: [...getCampaignsByAgency(agencyId)].sort(byNewest), source: "mock" };
}

export async function loadCampaignDetail(id: string): Promise<{ campaign: CampaignDetail | null; source: DataSource }> {
  await connection();
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabase();
      const { data: row, error } = await supabase.from("campaigns").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (row) {
        const [creatorsRes, deliverablesRes] = await Promise.all([
          supabase
            .from("campaign_creators")
            .select(`*, creators(${CREATOR_SELECT})`)
            .eq("campaign_id", id)
            .order("created_at", { ascending: true })
            .order("creator_id", { ascending: true }), // seeded rows share created_at: keep the chip order stable
          supabase.from("deliverables").select("*").eq("campaign_id", id).order("created_at", { ascending: false }).limit(100),
        ]);
        if (creatorsRes.error) throw creatorsRes.error;
        if (deliverablesRes.error) throw deliverablesRes.error;
        return {
          campaign: {
            ...toCampaign(row as CampaignRow),
            creators: (creatorsRes.data as CampaignCreatorRow[]).map((r) => toCampaignCreator(r)),
            deliverables: (deliverablesRes.data as DeliverableRow[]).map(toDeliverableItem),
          },
          source: "live",
        };
      }
    } catch (err) {
      unstable_rethrow(err);
      console.warn("[p4/live-data] campaign detail fell back to mock:", err instanceof Error ? err.message : JSON.stringify(err));
    }
  }
  return { campaign: getCampaign(id) ?? null, source: "mock" };
}
