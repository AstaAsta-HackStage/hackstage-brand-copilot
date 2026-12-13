/**
 * Seed v5 rows written over reset_demo()'s result (owner: P2). The database runs reset_demo v4 until migrations
 * 20261213020000 and 20261213020100 are applied; upserting the rows v5 holds gives the v5 demo state either way.
 * Built with the seed's own row builders from mock-data.ts, so it can't drift from the seed.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { MOCK_CAMPAIGNS } from "@/lib/mock-data";
import { isMissingBrandStatus } from "@/lib/supabase/brand-status";
import { toCampaignCreatorRow, toCampaignRow, toDeliverableRow } from "../../../../../supabase/seed/rows";

const withoutBrandStatus = (row: object) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== "brand_status"));

export async function writeSeedV5(db: SupabaseClient) {
  const campaigns = MOCK_CAMPAIGNS.map(toCampaignRow);
  const creators = MOCK_CAMPAIGNS.flatMap((c) => c.creators.map(toCampaignCreatorRow));
  const deliverables = MOCK_CAMPAIGNS.flatMap((c) => c.deliverables.map((d) => toDeliverableRow(d, c.createdAt)));

  const campaignsResult = await db.from("campaigns").upsert(campaigns);
  if (campaignsResult.error) throw campaignsResult.error;
  let creatorsResult = await db.from("campaign_creators").upsert(creators);
  if (isMissingBrandStatus(creatorsResult.error)) {
    creatorsResult = await db.from("campaign_creators").upsert(creators.map(withoutBrandStatus));
  }
  if (creatorsResult.error) throw creatorsResult.error;
  const deliverablesResult = await db.from("deliverables").upsert(deliverables);
  if (deliverablesResult.error) throw deliverablesResult.error;

  return { campaigns: campaigns.length, campaign_creators: creators.length, deliverables: deliverables.length };
}
