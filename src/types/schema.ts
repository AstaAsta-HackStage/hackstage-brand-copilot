/**
 * src/types/schema.ts — THE CONTRACT (owner: P2 since Dec 13, ex-P1)
 * ------------------------------------------------------------------
 * Shared between backend (P2/P3) and frontend (P4/P5).
 * FROZEN at Sat 10:45. Any change after 11:00 → announce on Discord
 * BEFORE merge so everyone can `git pull origin main`.
 *
 * Convention:
 *  - TS / API JSON = camelCase. DB columns = snake_case.
 *    Row <-> entity mappers live in src/lib/supabase/mappers.ts (P1).
 *  - Every entity has a Zod schema (`XxxSchema`) and an inferred type (`Xxx`).
 *    Use the Zod schemas for AI structured output (ai-sdk `generateObject`)
 *    and for validating request bodies in route handlers.
 */
import { z } from "zod";
import type { AccountRole } from "@/lib/routes";

/* ================================================================== */
/* Enums & shared primitives                                          */
/* ================================================================== */

export const NICHES = [
  "music",
  "comedy",
  "gaming_tech",
  "fitness_sports",
  "beauty_lifestyle",
  "food_street",
] as const;
export const NicheSchema = z.enum(NICHES);
export type Niche = z.infer<typeof NicheSchema>;

export const ROLES = ["agency", "creator", "brand"] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

/** Strict campaign state machine: draft → sent_to_brand → approved_by_brand → sent_to_creators → completed */
export const CAMPAIGN_STATUSES = [
  "draft",
  "sent_to_brand",
  "approved_by_brand",
  "sent_to_creators",
  "completed",
] as const;
export const CampaignStatusSchema = z.enum(CAMPAIGN_STATUSES);
export type CampaignStatus = z.infer<typeof CampaignStatusSchema>;

/** Allowed transitions — P2 enforces this in PATCH /api/campaigns/[id]/status */
export const CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  draft: ["sent_to_brand"],
  sent_to_brand: ["approved_by_brand", "draft"],
  approved_by_brand: ["sent_to_creators"],
  sent_to_creators: ["completed"],
  completed: [],
};

export const OFFER_STATUSES = ["pending", "sent", "accepted", "declined"] as const;
export const OfferStatusSchema = z.enum(OFFER_STATUSES);
export type OfferStatus = z.infer<typeof OfferStatusSchema>;

/** The brand's decision on one proposed creator, taken on the pitch while the campaign is sent_to_brand. */
export const BRAND_STATUSES = ["pending", "approved", "rejected"] as const;
export const BrandStatusSchema = z.enum(BRAND_STATUSES);
export type BrandStatus = z.infer<typeof BrandStatusSchema>;

export const DELIVERABLE_STATUSES = [
  "uploaded",
  "ai_checked",
  "agency_approved",
  "agency_rejected",
  "brand_approved",
  "revision_requested",
] as const;
export const DeliverableStatusSchema = z.enum(DELIVERABLE_STATUSES);
export type DeliverableStatus = z.infer<typeof DeliverableStatusSchema>;

export const RiskLevelSchema = z.enum(["low", "medium", "high"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const AuditSeveritySchema = z.enum(["pass", "warning", "fail"]);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const AuditCategorySchema = z.enum(["anpc", "competitor", "brief"]);
export type AuditCategory = z.infer<typeof AuditCategorySchema>;

/** EU AI Act (Art. 9.2) label — must be rendered on every AI-generated artifact */
export const AI_LABEL = "AI-Assisted (EU AI Act)" as const;

/* ================================================================== */
/* 1. AgencyTenant                                                    */
/* ================================================================== */
export const AgencyTenantSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  logoUrl: z.string().nullable(),
  primaryColor: z.string(), // hex, e.g. "#0EA5E9"
});
export type AgencyTenant = z.infer<typeof AgencyTenantSchema>;

/* ================================================================== */
/* 2. CreatorProfile                                                  */
/* ================================================================== */
export const CreatorProfileSchema = z.object({
  id: z.string().uuid(),
  agencyId: z.string().uuid(),
  handle: z.string(), // "@mara.beats"
  fullName: z.string(),
  niche: NicheSchema,
  tone: z.string(), // e.g. "energetic, ironic, Gen-Z slang"
  followers: z.number().int(),
  avgViews: z.number().int(),
  engagementRate: z.number(), // 0..1 (0.067 = 6.7%)
  rateEur: z.number(), // fee per TikTok
  audienceClusters: z.array(z.string()), // ["bucharest_genz_music", "festival_goers"]
  brandSafetyScore: z.number(), // 0..100
  bioSummary: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
});
export type CreatorProfile = z.infer<typeof CreatorProfileSchema>;

/* ================================================================== */
/* 3. BriefExtracted                                                  */
/* ================================================================== */
export const BriefExtractedSchema = z.object({
  brandName: z.string(),
  industry: z.string(),
  budgetEur: z.number(),
  objective: z.string(),
  targetAudience: z.string(),
  mandatoryMessages: z.array(z.string()),
  forbiddenTopics: z.array(z.string()),
  competitorBrands: z.array(z.string()),
  deadline: z.string().optional(), // ISO date
  brandUrl: z.string().optional(),
});
export type BriefExtracted = z.infer<typeof BriefExtractedSchema>;

/* ================================================================== */
/* 4. BrandRiskReport                                                 */
/* ================================================================== */
export const RiskSourceSchema = z.object({
  title: z.string(),
  url: z.string(),
  publishedAt: z.string().optional(),
  sentiment: z.enum(["positive", "neutral", "negative"]).optional(),
});
export type RiskSource = z.infer<typeof RiskSourceSchema>;

export const BrandRiskReportSchema = z.object({
  score: z.number().min(0).max(100), // 0 = safe, 100 = very risky
  riskLevel: RiskLevelSchema,
  summary: z.string(),
  redFlags: z.array(z.string()),
  positiveSignals: z.array(z.string()),
  sources: z.array(RiskSourceSchema),
});
export type BrandRiskReport = z.infer<typeof BrandRiskReportSchema>;

/* ================================================================== */
/* 5. OverlapGraphData (React Flow, P3 → P4/P5)                        */
/* ================================================================== */
export const GraphNodeSchema = z.object({
  id: z.string(), // creatorId
  label: z.string(), // handle
  niche: NicheSchema,
  followers: z.number().int(),
  rateEur: z.number(),
  selectedNaive: z.boolean(),
  selectedOptimized: z.boolean(),
});
export type GraphNode = z.infer<typeof GraphNodeSchema>;

export const GraphEdgeSchema = z.object({
  id: z.string(), // `${source}-${target}`
  source: z.string(),
  target: z.string(),
  overlapPct: z.number().min(0).max(1),
});
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

export const MixMetricsSchema = z.object({
  creatorIds: z.array(z.string()),
  totalCostEur: z.number(),
  totalReach: z.number().int(), // sum of followers / avg views
  uniqueReach: z.number().int(), // after removing overlap
  avgOverlapPct: z.number().min(0).max(1), // e.g. 0.42 naive, 0.08 optimized
  estViews: z.number().int(),
  cpvEur: z.number(), // cost per (unique) view
});
export type MixMetrics = z.infer<typeof MixMetricsSchema>;

export const OverlapGraphDataSchema = z.object({
  nodes: z.array(GraphNodeSchema),
  edges: z.array(GraphEdgeSchema),
  naiveMix: MixMetricsSchema,
  optimizedMix: MixMetricsSchema,
  savingsPct: z.number(), // unique-reach gain, e.g. 0.35 = +35%
});
export type OverlapGraphData = z.infer<typeof OverlapGraphDataSchema>;

/* ================================================================== */
/* 6. TikTokConcept                                                   */
/* ================================================================== */
export const ScriptBeatSchema = z.object({
  sec: z.string(), // "0-3", "3-8"
  action: z.string(),
  voiceover: z.string(),
});
export type ScriptBeat = z.infer<typeof ScriptBeatSchema>;

export const TikTokConceptSchema = z.object({
  id: z.string(),
  creatorId: z.string(),
  title: z.string(),
  hook0to3s: z.string(),
  scriptBeats: z.array(ScriptBeatSchema),
  cta: z.string(),
  audioUrl: z.string().optional(),
  /** Pregenerated storyboard visual (public URL in BUCKETS.conceptImages). Optional: absent = UI fallback. */
  imageUrl: z.string().optional(),
  aiLabel: z.literal(AI_LABEL),
});
export type TikTokConcept = z.infer<typeof TikTokConceptSchema>;

/* ================================================================== */
/* 7. VideoAuditMarker                                                */
/* ================================================================== */
export const VideoAuditMarkerSchema = z.object({
  timestampSec: z.number(),
  category: AuditCategorySchema,
  severity: AuditSeveritySchema,
  label: z.string(),
  fixSuggestion: z.string(),
});
export type VideoAuditMarker = z.infer<typeof VideoAuditMarkerSchema>;

/* ================================================================== */
/* 8. VideoAuditReport                                                */
/* ================================================================== */
export const VideoAuditReportSchema = z.object({
  overallStatus: AuditSeveritySchema,
  anpcCompliant: z.boolean(),
  competitorsDetected: z.array(z.string()),
  briefScore: z.number().min(0).max(100),
  markers: z.array(VideoAuditMarkerSchema),
});
export type VideoAuditReport = z.infer<typeof VideoAuditReportSchema>;

/* ================================================================== */
/* 9. DeliverableItem                                                 */
/* ================================================================== */
export const DeliverableItemSchema = z.object({
  id: z.string().uuid(),
  campaignId: z.string().uuid(),
  creatorId: z.string().uuid(),
  videoUrl: z.string(),
  durationSec: z.number().optional(),
  status: DeliverableStatusSchema,
  audit: VideoAuditReportSchema.optional(),
  brandFeedback: z.string().optional(),
  createdAt: z.string().optional(),
});
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;

/* ================================================================== */
/* Aggregates used by pages (campaign detail / pitch microsite)       */
/* ================================================================== */
export const CampaignCreatorSchema = z.object({
  id: z.string().uuid(),
  campaignId: z.string().uuid(),
  creatorId: z.string().uuid(),
  allocatedFeeEur: z.number(),
  uniqueReachEst: z.number().int(),
  concepts: z.array(TikTokConceptSchema),
  offerStatus: OfferStatusSchema,
  brandStatus: BrandStatusSchema.optional(), // absent = "pending"; only approved creators get the offer
  creator: CreatorProfileSchema.optional(), // joined for UI convenience
});
export type CampaignCreator = z.infer<typeof CampaignCreatorSchema>;

export const CampaignSchema = z.object({
  id: z.string().uuid(),
  agencyId: z.string().uuid(),
  brandName: z.string(),
  brandUrl: z.string().nullable(),
  budgetEur: z.number(),
  status: CampaignStatusSchema,
  brief: BriefExtractedSchema.nullable(),
  risk: BrandRiskReportSchema.nullable(),
  matchSummary: OverlapGraphDataSchema.nullable(),
  pitchSlug: z.string().nullable(),
  createdAt: z.string(),
});
export type Campaign = z.infer<typeof CampaignSchema>;

/** GET /api/campaigns/[id] response */
export const CampaignDetailSchema = CampaignSchema.extend({
  creators: z.array(CampaignCreatorSchema),
  deliverables: z.array(DeliverableItemSchema),
});
export type CampaignDetail = z.infer<typeof CampaignDetailSchema>;

/* ================================================================== */
/* API contracts — the 8 routes (src/app/api/*)                       */
/* Owner → consumer noted per route. All errors: ApiError.            */
/* ================================================================== */
export const ApiErrorSchema = z.object({
  error: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

/** Every AI route may answer from cache when Demo Safe Mode is on. */
export const ResponseMetaSchema = z.object({
  source: z.enum(["live", "cache", "mock"]),
  ms: z.number().optional(),
});
export type ResponseMeta = z.infer<typeof ResponseMetaSchema>;

// 1. GET /api/creators?agencyId=&niche=&maxRateEur=   (P2 → P4)
export const CreatorsQuerySchema = z.object({
  agencyId: z.string().uuid(),
  niche: NicheSchema.optional(),
  maxRateEur: z.coerce.number().optional(),
});
export type CreatorsQuery = z.infer<typeof CreatorsQuerySchema>;
export type CreatorsResponse = { creators: CreatorProfile[] };

// 2. GET /api/campaigns?agencyId=  |  POST /api/campaigns   (P2 → P4, P5)
export const CreateCampaignRequestSchema = z.object({
  agencyId: z.string().uuid(),
  brandName: z.string(),
  brandUrl: z.string().optional(),
  budgetEur: z.number(),
  brief: BriefExtractedSchema.optional(),
  risk: BrandRiskReportSchema.optional(),
});
export type CreateCampaignRequest = z.infer<typeof CreateCampaignRequestSchema>;
export type CampaignsResponse = { campaigns: Campaign[] };
export type CampaignResponse = { campaign: Campaign };
//    GET /api/campaigns/[id] → CampaignDetail   (also accepts pitchSlug via ?slug=)
export type CampaignDetailResponse = { campaign: CampaignDetail };

// 3. PATCH /api/campaigns/[id]/status   (P2 → P4, P5)
export const UpdateCampaignStatusRequestSchema = z.object({
  status: CampaignStatusSchema,
});
export type UpdateCampaignStatusRequest = z.infer<typeof UpdateCampaignStatusRequestSchema>;

// 4. POST /api/deliverables (multipart: file + campaignId + creatorId) | PATCH /api/deliverables   (P2 → P4, P5)
export const CreateDeliverableFieldsSchema = z.object({
  campaignId: z.string().uuid(),
  creatorId: z.string().uuid(),
});
export const UpdateDeliverableRequestSchema = z.object({
  id: z.string().uuid(),
  status: DeliverableStatusSchema.optional(),
  audit: VideoAuditReportSchema.optional(),
  brandFeedback: z.string().optional(),
});
export type UpdateDeliverableRequest = z.infer<typeof UpdateDeliverableRequestSchema>;
export type DeliverableResponse = { deliverable: DeliverableItem };

// 5. POST /api/brief (multipart: file?=PDF | json: { url })   (P2 → P4)
export const BriefRequestSchema = z.object({
  agencyId: z.string().uuid(),
  url: z.string().url().optional(),
  demoKey: z.enum(["energy_drink", "lumina_skin"]).optional(), // Cached Safe Fallback
});
export type BriefRequest = z.infer<typeof BriefRequestSchema>;
export type BriefResponse = {
  brief: BriefExtracted;
  risk: BrandRiskReport;
  campaignId?: string;
  meta: ResponseMeta;
};

// 6. POST /api/match   (P3 → P4, P5)
export const MatchRequestSchema = z.object({
  agencyId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  brief: BriefExtractedSchema,
  budgetEur: z.number(),
  maxCreators: z.number().int().default(4),
});
export type MatchRequest = z.input<typeof MatchRequestSchema>;
export type MatchResponse = {
  graph: OverlapGraphData;
  concepts: TikTokConcept[]; // 3 per optimized creator
  meta: ResponseMeta;
};

// 7. POST /api/audit-video   (P3 → P4)
export const AuditVideoRequestSchema = z.object({
  deliverableId: z.string().uuid().optional(),
  videoUrl: z.string(),
  brief: BriefExtractedSchema,
});
export type AuditVideoRequest = z.infer<typeof AuditVideoRequestSchema>;
export type AuditVideoResponse = { audit: VideoAuditReport; meta: ResponseMeta };

// 8. POST /api/voiceover   (P3 → P4, P5)
export const VoiceoverRequestSchema = z.object({
  conceptId: z.string(),
  text: z.string().max(1200),
  voiceId: z.string().optional(),
});
export type VoiceoverRequest = z.infer<typeof VoiceoverRequestSchema>;
export type VoiceoverResponse = { audioUrl: string; cached: boolean; meta: ResponseMeta };

// 9. GET /api/offers | PATCH /api/offers   (P2 → P4) — the signed-in creator's offers and its answer
export const OfferDecisionRequestSchema = z.object({
  campaignId: z.string().uuid(),
  decision: z.enum(["accepted", "declined"]),
});
export type OfferDecisionRequest = z.infer<typeof OfferDecisionRequestSchema>;
export type CreatorOffer = { campaign: Campaign; offer: CampaignCreator };
export type OffersResponse = { offers: CreatorOffer[] };
export type OfferResponse = { offer: CampaignCreator };

// 10. GET /api/admin/accounts   (P2 → P5) — every demo account, for the super admin's /admin page
export type AdminAccount = {
  id: string;
  email: string;
  role: AccountRole;
  agencyId: string | null;
  agencyName: string | null;
  creatorId: string | null;
  creatorHandle: string | null;
  lastSignInAt: string | null;
};
export type AdminAccountsResponse = { accounts: AdminAccount[] };

// 11. PATCH /api/campaigns/[id]/creators   (P2 → P5) — the signed-in brand accepts or rejects one proposed creator
export const BrandCreatorDecisionRequestSchema = z.object({
  creatorId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});
export type BrandCreatorDecisionRequest = z.infer<typeof BrandCreatorDecisionRequestSchema>;
export type BrandCreatorDecisionResponse = { creator: CampaignCreator };

/* ================================================================== */
/* Realtime channel names (P2 lib/realtime.ts uses these)              */
/* ================================================================== */
export const REALTIME = {
  deliverables: (campaignId: string) => `deliverables:${campaignId}`,
  campaign: (campaignId: string) => `campaign:${campaignId}`,
} as const;

/* ================================================================== */
/* Storage buckets                                                    */
/* ================================================================== */
export const BUCKETS = {
  briefs: "briefs",
  deliverables: "deliverables-video",
  voiceovers: "voiceovers",
  /** Public read, service-role writes; jpeg/png/webp ≤ 5 MB (migration 20261212210000). */
  conceptImages: "concept-images",
} as const;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
