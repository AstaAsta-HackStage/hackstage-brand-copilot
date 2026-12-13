/**
 * Contract entity (camelCase) → DB row (snake_case) builders for the seed (owner: P1). Pure.
 * Inverse of the `toXxx` mappers in src/lib/supabase/mappers.ts — the dry run round-trips
 * every seed row through those mappers, so what the API serves === what the seed wrote.
 *
 * Column lists mirror supabase/migrations/20261212100000_init.sql. Columns with DB defaults
 * that the seed does not pin (agencies / creators / campaign_creators.created_at, *.updated_at,
 * creators.embedding) are omitted on purpose: an upsert then leaves them untouched.
 */
import type {
  AgencyTenant,
  Campaign,
  CampaignCreator,
  CreatorProfile,
  DeliverableItem,
  Niche,
} from "@/types/schema";
import type {
  AgencyRow,
  CampaignCreatorRow,
  CampaignRow,
  CreatorOverlapRow,
  CreatorRow,
  DeliverableRow,
} from "@/lib/supabase/mappers";
import type { SeedOverlap } from "./reach";

export type AgencySeedRow = Omit<AgencyRow, "created_at">;
export type CreatorSeedRow = Omit<CreatorRow, "embedding" | "created_at">;
export type CampaignSeedRow = Omit<CampaignRow, "updated_at">;
export type CampaignCreatorSeedRow = Omit<CampaignCreatorRow, "creators" | "created_at">;
export type DeliverableSeedRow = Omit<DeliverableRow, "updated_at">;

export const toAgencyRow = (a: AgencyTenant): AgencySeedRow => ({
  id: a.id,
  slug: a.slug,
  name: a.name,
  logo_url: a.logoUrl,
  primary_color: a.primaryColor,
});

export const toCreatorRow = (c: CreatorProfile): CreatorSeedRow => ({
  id: c.id,
  agency_id: c.agencyId,
  handle: c.handle,
  full_name: c.fullName,
  niche: c.niche,
  tone: c.tone,
  followers: c.followers,
  avg_views: c.avgViews,
  engagement_rate: c.engagementRate,
  rate_eur: c.rateEur,
  audience_clusters: c.audienceClusters,
  bio_summary: c.bioSummary ?? null,
  brand_safety_score: c.brandSafetyScore,
  avatar_url: c.avatarUrl ?? null,
});

export const toOverlapRow = (o: SeedOverlap): CreatorOverlapRow => ({
  agency_id: o.agencyId,
  creator_a_id: o.a,
  creator_b_id: o.b,
  overlap_pct: o.overlapPct,
});

export const toCampaignRow = (c: Campaign): CampaignSeedRow => ({
  id: c.id,
  agency_id: c.agencyId,
  brand_name: c.brandName,
  brand_url: c.brandUrl,
  budget_eur: c.budgetEur,
  status: c.status,
  brief_json: c.brief,
  risk_json: c.risk,
  match_summary_json: c.matchSummary,
  pitch_slug: c.pitchSlug,
  created_at: c.createdAt,
});

export const toCampaignCreatorRow = (cc: Omit<CampaignCreator, "creator">): CampaignCreatorSeedRow => ({
  id: cc.id,
  campaign_id: cc.campaignId,
  creator_id: cc.creatorId,
  allocated_fee_eur: cc.allocatedFeeEur,
  unique_reach_est: cc.uniqueReachEst,
  concepts_json: cc.concepts,
  offer_status: cc.offerStatus,
  brand_status: cc.brandStatus ?? "pending",
});

/** `fallbackCreatedAt` keeps the row deterministic when a deliverable has no createdAt. */
export const toDeliverableRow = (d: DeliverableItem, fallbackCreatedAt: string): DeliverableSeedRow => ({
  id: d.id,
  campaign_id: d.campaignId,
  creator_id: d.creatorId,
  video_url: d.videoUrl,
  duration_sec: d.durationSec ?? null,
  status: d.status,
  audit_json: d.audit ?? null,
  brand_feedback: d.brandFeedback ?? null,
  created_at: d.createdAt ?? fallbackCreatedAt,
});

/* ================================================================== */
/* Embeddings                                                         */
/* ================================================================== */
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMS = 768;

const NICHE_LABELS: Record<Niche, string> = {
  music: "music (trap, festival, live sets)",
  comedy: "comedy (sketches, vlogs)",
  gaming_tech: "gaming and tech",
  fitness_sports: "fitness and sports",
  beauty_lifestyle: "beauty and lifestyle",
  food_street: "street food",
};

/**
 * The document that gets embedded for a creator (taskType RETRIEVAL_DOCUMENT):
 * niche + tone + audience clusters + bio. P3: embed the brief with RETRIEVAL_QUERY,
 * same model and dimensions, then call match_creators().
 */
export function creatorEmbeddingText(
  c: Pick<CreatorProfile, "niche" | "tone" | "audienceClusters" | "bioSummary">,
): string {
  const audience = c.audienceClusters.map((cluster) => cluster.replace(/_/g, " ")).join(", ");
  return [`Niche: ${NICHE_LABELS[c.niche]}.`, `Tone: ${c.tone}.`, `Audience: ${audience}.`, c.bioSummary ?? ""]
    .join(" ")
    .trim();
}

/** L2-normalise (768-dim truncations of gemini-embedding-001 are not unit length). */
export function l2Normalize(values: readonly number[]): number[] {
  const norm = Math.sqrt(values.reduce((s, v) => s + v * v, 0));
  if (!Number.isFinite(norm) || norm === 0) throw new Error("cannot normalise a zero / non-finite embedding");
  return values.map((v) => v / norm);
}

/** pgvector text format: "[0.0123,-0.0456,…]" (float4 precision is plenty). */
export const toVectorLiteral = (values: readonly number[]) => `[${values.map((v) => Number(v.toFixed(8))).join(",")}]`;

/** pgvector text → number[] (PostgREST returns vector columns as "[…]" strings). */
export function parseVectorLiteral(value: unknown): number[] | null {
  if (Array.isArray(value)) return value.map(Number);
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(Number) : null;
  } catch {
    return null;
  }
}
