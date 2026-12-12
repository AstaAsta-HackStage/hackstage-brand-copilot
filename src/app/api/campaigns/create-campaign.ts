import { createAdminSupabase } from "@/lib/supabase/admin";
import { fromCreateCampaignRequest, toCampaign, type CampaignRow } from "@/lib/supabase/mappers";
import type { Campaign, CreateCampaignRequest } from "@/types/schema";
import { dbDeadline } from "./db-deadline";

const PG_UNIQUE_VIOLATION = "23505";
const PG_FOREIGN_KEY_VIOLATION = "23503";

export class UnknownAgencyError extends Error {
  constructor(agencyId: string) {
    super(`Unknown agency ${agencyId}`);
    this.name = "UnknownAgencyError";
  }
}

/** Inserts a draft campaign with its own pitch slug. Used by POST /api/campaigns and by a live POST /api/brief. */
export async function createCampaign(req: CreateCampaignRequest): Promise<Campaign> {
  const supabase = createAdminSupabase();
  // pitch_slug is unique; a random suffix makes a clash unlikely, so retry a couple of times instead of locking.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("campaigns")
      .insert({ ...fromCreateCampaignRequest(req), pitch_slug: pitchSlug(req.brandName) })
      .select("*")
      .abortSignal(dbDeadline())
      .single();

    if (error?.code === PG_UNIQUE_VIOLATION) continue;
    if (error?.code === PG_FOREIGN_KEY_VIOLATION) throw new UnknownAgencyError(req.agencyId);
    if (error) throw error;
    return toCampaign(data as CampaignRow);
  }
  throw new Error("pitch_slug collided 3 times");
}

/** "Lumina Skin" → "lumina-skin-4f9a2c" */
function pitchSlug(brandName: string): string {
  const base = brandName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomUUID().slice(0, 6);
  return base ? `${base}-${suffix}` : `campaign-${suffix}`;
}
