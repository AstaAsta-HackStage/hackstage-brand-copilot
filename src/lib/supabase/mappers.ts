/**
 * src/lib/supabase/mappers.ts — DB row (snake_case) ⇄ contract entity (camelCase). Owner: P1.
 * ------------------------------------------------------------------
 * P2/P3: use these in every route handler instead of hand-mapping rows, so the
 * API JSON always matches src/types/schema.ts.
 *  - `toXxx(row)`  → contract entity (GET responses).
 *  - `fromXxx(req)` → row / partial row for `.insert()` / `.update()`.
 * Mappers never throw: numeric strings are coerced (NaN → 0), bad jsonb becomes
 * null / [] / undefined and unknown enum values fall back to the first state,
 * so one bad row can't 500 a page. Nullable columns the contract requires
 * (creators.tone / engagement_rate / brand_safety_score, campaign_creators
 * .allocated_fee_eur / unique_reach_est) map null → "" / 0. `embedding` is never exposed.
 */
import type { z } from "zod";
import {
  AI_LABEL,
  BrandRiskReportSchema,
  BriefExtractedSchema,
  CAMPAIGN_STATUSES,
  DELIVERABLE_STATUSES,
  NICHES,
  OFFER_STATUSES,
  BRAND_STATUSES,
  OverlapGraphDataSchema,
  TikTokConceptSchema,
  VideoAuditReportSchema,
  type AgencyTenant,
  type Campaign,
  type CampaignCreator,
  type CampaignStatus,
  type CreateCampaignRequest,
  type CreatorProfile,
  type DeliverableItem,
  type DeliverableStatus,
  type GraphEdge,
  type TikTokConcept,
  type UpdateDeliverableRequest,
} from "@/types/schema";

/* ================================================================== */
/* Row types — mirror supabase/migrations/20261212100000_init.sql      */
/* exactly (nullability included). PostgREST JSON: numeric →           */
/* number | string, int → number, jsonb → unknown, timestamptz → ISO.  */
/* ================================================================== */
export type AgencyRow = {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  primary_color: string;
  created_at: string;
};

export type CreatorRow = {
  id: string;
  agency_id: string;
  handle: string;
  full_name: string;
  niche: string; // CHECK-constrained to NICHES
  tone: string | null;
  followers: number; // int not null default 0
  avg_views: number; // int not null default 0
  engagement_rate: number | string | null; // numeric(6,4), 0..1
  rate_eur: number | string; // numeric(10,2) not null
  audience_clusters: string[]; // text[] not null default '{}'
  bio_summary: string | null;
  brand_safety_score: number | null; // int 0..100
  avatar_url: string | null;
  /** Optional so selects that skip it (see CREATOR_SELECT) still type-check. */
  embedding?: string | number[] | null;
  created_at: string;
};

export type CreatorOverlapRow = {
  agency_id: string;
  creator_a_id: string;
  creator_b_id: string;
  overlap_pct: number | string; // numeric(5,4) not null, 0..1
};

export type CampaignRow = {
  id: string;
  agency_id: string;
  brand_name: string;
  brand_url: string | null;
  budget_eur: number | string; // numeric(12,2) not null
  status: string; // not null default 'draft', CHECK-constrained to CAMPAIGN_STATUSES
  brief_json: unknown; // jsonb, nullable
  risk_json: unknown; // jsonb, nullable
  match_summary_json: unknown; // jsonb, nullable
  pitch_slug: string | null;
  created_at: string;
  updated_at: string;
};

export type CampaignCreatorRow = {
  id: string;
  campaign_id: string;
  creator_id: string;
  allocated_fee_eur: number | string | null; // numeric(10,2)
  unique_reach_est: number | null; // int
  concepts_json: unknown; // jsonb not null default '[]'
  offer_status: string; // not null default 'pending', CHECK-constrained to OFFER_STATUSES
  brand_status?: string; // not null default 'pending', CHECK-constrained to BRAND_STATUSES; absent before migration 20261213020000
  created_at: string;
  /** Present when selected as `*, creators(<CREATOR_SELECT>)` (PostgREST embed). */
  creators?: CreatorRow | null;
};

export type DeliverableRow = {
  id: string;
  campaign_id: string;
  creator_id: string;
  video_url: string;
  duration_sec: number | string | null; // numeric
  status: string; // not null default 'uploaded', CHECK-constrained to DELIVERABLE_STATUSES
  audit_json: unknown; // jsonb, nullable
  brand_feedback: string | null;
  created_at: string;
  updated_at: string; // also maintained by the deliverables_set_updated_at trigger
};

/** Creator columns without the 768-dim embedding — use in `.select(CREATOR_SELECT)`. */
export const CREATOR_SELECT =
  "id, agency_id, handle, full_name, niche, tone, followers, avg_views, engagement_rate, rate_eur, audience_clusters, bio_summary, brand_safety_score, avatar_url, created_at";

/* ================================================================== */
/* Coercion helpers                                                   */
/* ================================================================== */
/** numeric (number | string | null) → finite number; NaN / null → 0. */
export function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** numeric → integer (Math.round). */
export function int(v: unknown): number {
  return Math.round(num(v));
}

function optNum(v: unknown): number | undefined {
  return v === null || v === undefined || v === "" ? undefined : num(v);
}

function oneOf<T extends string>(values: readonly T[], v: unknown, fallback: T): T {
  return (values as readonly unknown[]).includes(v) ? (v as T) : fallback;
}

/** jsonb → typed value via Zod; also accepts double-encoded JSON strings. null on any failure. */
function parseJson<T>(schema: z.ZodType<T>, value: unknown): T | null {
  if (value === null || value === undefined) return null;
  let input = value;
  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch {
      return null;
    }
  }
  const res = schema.safeParse(input);
  return res.success ? res.data : null;
}

/** Keeps every valid concept; the EU AI Act label is a constant, so it is always (re)applied. */
function parseConcepts(value: unknown): TikTokConcept[] {
  let input = value;
  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(input)) return [];
  return input.flatMap((c) => {
    if (!c || typeof c !== "object") return [];
    const res = TikTokConceptSchema.safeParse({ ...c, aiLabel: AI_LABEL });
    return res.success ? [res.data] : [];
  });
}

/* ================================================================== */
/* Row → entity                                                       */
/* ================================================================== */
export function toAgencyTenant(row: AgencyRow): AgencyTenant {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    logoUrl: row.logo_url ?? null,
    primaryColor: row.primary_color,
  };
}

export function toCreatorProfile(row: CreatorRow): CreatorProfile {
  return {
    id: row.id,
    agencyId: row.agency_id,
    handle: row.handle,
    fullName: row.full_name,
    niche: oneOf(NICHES, row.niche, NICHES[0]),
    // Nullable column, required by the contract → null maps to "" (no tone on file).
    tone: row.tone ?? "",
    followers: int(row.followers),
    avgViews: int(row.avg_views),
    // Nullable column, required by the contract → null maps to 0 (num() handles it).
    engagementRate: num(row.engagement_rate),
    rateEur: num(row.rate_eur),
    audienceClusters: row.audience_clusters,
    // Nullable column, required by the contract → null maps to 0 (conservative: "not vetted").
    brandSafetyScore: num(row.brand_safety_score),
    bioSummary: row.bio_summary ?? undefined,
    avatarUrl: row.avatar_url ?? null,
  };
}

export function toCampaign(row: CampaignRow): Campaign {
  return {
    id: row.id,
    agencyId: row.agency_id,
    brandName: row.brand_name,
    brandUrl: row.brand_url ?? null,
    budgetEur: num(row.budget_eur),
    status: oneOf(CAMPAIGN_STATUSES, row.status, "draft"),
    brief: parseJson(BriefExtractedSchema, row.brief_json),
    risk: parseJson(BrandRiskReportSchema, row.risk_json),
    matchSummary: parseJson(OverlapGraphDataSchema, row.match_summary_json),
    pitchSlug: row.pitch_slug ?? null,
    createdAt: row.created_at,
  };
}

/** Joins `creator` when a creator row is passed (or embedded as `row.creators`). */
export function toCampaignCreator(row: CampaignCreatorRow, creatorRow?: CreatorRow | null): CampaignCreator {
  const joined = creatorRow ?? row.creators ?? null;
  return {
    id: row.id,
    campaignId: row.campaign_id,
    creatorId: row.creator_id,
    // Nullable columns, required by the contract → null maps to 0 (not allocated / not estimated yet).
    allocatedFeeEur: num(row.allocated_fee_eur),
    uniqueReachEst: int(row.unique_reach_est),
    concepts: parseConcepts(row.concepts_json),
    offerStatus: oneOf(OFFER_STATUSES, row.offer_status, "pending"),
    // Without the column, an offer that went out means the brand approved the creator.
    brandStatus:
      row.brand_status !== undefined
        ? oneOf(BRAND_STATUSES, row.brand_status, "pending")
        : row.offer_status === "pending"
          ? "pending"
          : "approved",
    ...(joined ? { creator: toCreatorProfile(joined) } : {}),
  };
}

export function toDeliverableItem(row: DeliverableRow): DeliverableItem {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    creatorId: row.creator_id,
    videoUrl: row.video_url,
    durationSec: optNum(row.duration_sec),
    status: oneOf(DELIVERABLE_STATUSES, row.status, "uploaded"),
    audit: parseJson(VideoAuditReportSchema, row.audit_json) ?? undefined,
    brandFeedback: row.brand_feedback ?? undefined,
    createdAt: row.created_at,
  };
}

/** creator_overlaps row → React Flow edge (id `${a}-${b}`, overlapPct clamped to 0..1). */
export function toGraphEdge(row: CreatorOverlapRow): GraphEdge {
  return {
    id: `${row.creator_a_id}-${row.creator_b_id}`,
    source: row.creator_a_id,
    target: row.creator_b_id,
    overlapPct: Math.min(1, Math.max(0, num(row.overlap_pct))),
  };
}

/* ================================================================== */
/* Request → row (inserts / updates)                                  */
/* ================================================================== */
export type CampaignInsertRow = Pick<
  CampaignRow,
  "agency_id" | "brand_name" | "brand_url" | "budget_eur" | "brief_json" | "risk_json"
> & { status: CampaignStatus };

/** POST /api/campaigns body → insert row. New campaigns always start as "draft". */
export function fromCreateCampaignRequest(req: CreateCampaignRequest): CampaignInsertRow {
  return {
    agency_id: req.agencyId,
    brand_name: req.brandName,
    brand_url: req.brandUrl ?? null,
    budget_eur: req.budgetEur,
    status: "draft",
    brief_json: req.brief ?? null,
    risk_json: req.risk ?? null,
  };
}

export type DeliverableUpdateRow = Partial<Pick<DeliverableRow, "audit_json" | "brand_feedback" | "updated_at">> & {
  status?: DeliverableStatus;
};

/**
 * PATCH /api/deliverables body → partial row. Only fields present in the request
 * are set (absent ≠ null); `id` is not included — use it in `.eq("id", req.id)`.
 */
export function fromUpdateDeliverable(req: UpdateDeliverableRequest): DeliverableUpdateRow {
  // The deliverables_set_updated_at trigger overwrites this with now(); it is set here
  // only so the patch is never an empty object.
  const patch: DeliverableUpdateRow = { updated_at: new Date().toISOString() };
  if (req.status !== undefined) patch.status = req.status;
  if (req.audit !== undefined) patch.audit_json = req.audit;
  if (req.brandFeedback !== undefined) patch.brand_feedback = req.brandFeedback;
  return patch;
}
