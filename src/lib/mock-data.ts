/**
 * Mock data (owner: P1) — SAME SHAPE as the real API responses (src/types/schema.ts).
 * P4/P5 build against this until the routes are live. STRUCTURE ONLY — filled by 10:45:
 *  - 2 agencies (Wave Talent Lab, Nova Records), 12 creators (2 per niche), overlap edges
 *  - VOLTZ Energy (sent_to_creators, deliverables fail+pass) & Lumina Skin (sent_to_brand)
 */
import type {
  AgencyTenant,
  BrandRiskReport,
  BriefExtracted,
  CampaignDetail,
  CreatorProfile,
  GraphEdge,
  OverlapGraphData,
  TikTokConcept,
  VideoAuditReport,
} from "@/types/schema";

export const DEMO_CAMPAIGN_ID = "d0000000-0000-4000-8000-000000000001";
export const DEMO_CREATOR_ID = ""; // TODO

export const MOCK_AGENCIES: AgencyTenant[] = [
  { id: "11111111-1111-4111-8111-111111111111", slug: "wave-talent-lab", name: "Wave Talent Lab", logoUrl: null, primaryColor: "#0EA5E9" },
  { id: "22222222-2222-4222-8222-222222222222", slug: "nova-records", name: "Nova Records", logoUrl: null, primaryColor: "#F97316" },
];

export const MOCK_CREATORS: CreatorProfile[] = []; // TODO
export const MOCK_OVERLAPS: GraphEdge[] = []; // TODO
export const MOCK_BRIEF_VOLTZ = null as unknown as BriefExtracted; // TODO
export const MOCK_RISK_VOLTZ = null as unknown as BrandRiskReport; // TODO
export const MOCK_GRAPH_VOLTZ = null as unknown as OverlapGraphData; // TODO
export const MOCK_CONCEPTS_VOLTZ: TikTokConcept[] = []; // TODO
export const MOCK_AUDIT_FAIL = null as unknown as VideoAuditReport; // TODO
export const MOCK_AUDIT_PASS = null as unknown as VideoAuditReport; // TODO
export const MOCK_CAMPAIGNS: CampaignDetail[] = []; // TODO

export const getAgency = (idOrSlug: string) => MOCK_AGENCIES.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
export const getCampaign = (id: string) => MOCK_CAMPAIGNS.find((c) => c.id === id);
export const getCampaignBySlug = (slug: string) => MOCK_CAMPAIGNS.find((c) => c.pitchSlug === slug);
