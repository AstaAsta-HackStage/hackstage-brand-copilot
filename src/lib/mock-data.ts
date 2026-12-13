/**
 * Mock data (owner: P1) — SAME SHAPE as the real API responses (src/types/schema.ts).
 * P4/P5 build against this until the routes are live; P3 may reuse it as Cached Safe Fallback.
 *  - 2 agencies (Wave Talent Lab, Nova Records), 12 creators (2 per niche), overlap edges
 *  - VOLTZ Energy (sent_to_creators, deliverables fail+pass) & Lumina Skin (sent_to_brand)
 *
 * GDPR Art. 9.5 / hackathon Art. 9: every person, brand, outlet and URL below is FICTIONAL
 * (all domains use the reserved `.example` TLD). Deterministic: no Math.random / Date.now.
 *
 * The 12 creators are also the first 12 rows of the DB seed (supabase/seed) — keep ids stable.
 * Run `assertMockData()` (e.g. from a tsx script) after editing to Zod-validate everything.
 */
import { z } from "zod";
import {
  AI_LABEL,
  AgencyTenantSchema,
  BrandRiskReportSchema,
  BriefExtractedSchema,
  CampaignDetailSchema,
  CreatorProfileSchema,
  GraphEdgeSchema,
  OverlapGraphDataSchema,
  TikTokConceptSchema,
  VideoAuditReportSchema,
} from "@/types/schema";
import type {
  AgencyTenant,
  BrandRiskReport,
  BriefExtracted,
  BriefRequest,
  CampaignCreator,
  CampaignDetail,
  CreatorProfile,
  DeliverableItem,
  GraphEdge,
  GraphNode,
  MixMetrics,
  OverlapGraphData,
  ScriptBeat,
  TikTokConcept,
  VideoAuditReport,
} from "@/types/schema";

/* ================================================================== */
/* Fixed ids (shared with supabase/seed and P3 fallbacks)              */
/* ================================================================== */
export const AGENCY_IDS = {
  wave: "11111111-1111-4111-8111-111111111111",
  nova: "22222222-2222-4222-8222-222222222222",
} as const;

export const MOCK_CAMPAIGN_IDS = {
  voltz: "d0000000-0000-4000-8000-000000000001",
  lumina: "d0000000-0000-4000-8000-000000000002",
  trotix: "d0000000-0000-4000-8000-000000000003",
} as const;

/**
 * Creator ids c0000000-0000-4000-8000-0000000000NN: 01..12 (2 per niche in NICHES order) + Nova's three
 * musicians 15..17 (the seed's c…13–40 are defined in supabase/seed/data.ts; ids never change).
 */
const C = {
  maraBeats: "c0000000-0000-4000-8000-000000000001", // music        · Wave
  vladNocturn: "c0000000-0000-4000-8000-000000000002", // music        · Wave
  ioanaZice: "c0000000-0000-4000-8000-000000000003", // comedy       · Wave
  tudorGlumeste: "c0000000-0000-4000-8000-000000000004", // comedy       · Wave
  raduRespawn: "c0000000-0000-4000-8000-000000000005", // gaming_tech  · Wave
  biancaBytes: "c0000000-0000-4000-8000-000000000006", // gaming_tech  · Nova
  alexLifts: "c0000000-0000-4000-8000-000000000007", // fitness      · Wave
  sorinSprint: "c0000000-0000-4000-8000-000000000008", // fitness      · Nova
  elizaGlowup: "c0000000-0000-4000-8000-000000000009", // beauty       · Wave
  dariaSkin: "c0000000-0000-4000-8000-000000000010", // beauty       · Wave
  miciCovrigi: "c0000000-0000-4000-8000-000000000011", // food_street  · Wave
  iasiFood: "c0000000-0000-4000-8000-000000000012", // food_street  · Nova
  nadiaVocals: "c0000000-0000-4000-8000-000000000015", // music        · Nova (Trotix headliner)
  ediDrillro: "c0000000-0000-4000-8000-000000000016", // music        · Nova
  tomaVinyl: "c0000000-0000-4000-8000-000000000017", // music        · Nova
} as const;
export const MOCK_CREATOR_IDS = C;

export const DEMO_CAMPAIGN_ID = MOCK_CAMPAIGN_IDS.voltz;
/** Creator phone-demo persona: @radu.respawn (VOLTZ optimized mix, has the failing deliverable). */
export const DEMO_CREATOR_ID: string = C.raduRespawn;

/* ================================================================== */
/* Agencies                                                           */
/* ================================================================== */
export const MOCK_AGENCIES: AgencyTenant[] = [
  { id: "11111111-1111-4111-8111-111111111111", slug: "wave-talent-lab", name: "Wave Talent Lab", logoUrl: "/assets/logo-wave-talent-lab-on-dark.svg", primaryColor: "#2563EB" },
  { id: "22222222-2222-4222-8222-222222222222", slug: "nova-records", name: "Nova Records", logoUrl: "/assets/logo-nova-records-on-dark.svg", primaryColor: "#E11D48" },
];

/* ================================================================== */
/* Creators — 15: 9 Wave (01–05, 07, 09–11) + 6 Nova (06, 08, 12, 15–17) */
/* ================================================================== */
export const MOCK_CREATORS: CreatorProfile[] = [
  {
    id: C.maraBeats,
    agencyId: AGENCY_IDS.wave,
    handle: "@mara.beats",
    fullName: "Mara Constantinescu",
    niche: "music",
    tone: "cald, jucăuș, geek de producție, slang Gen-Z RO/EN",
    followers: 418_600,
    avgViews: 117_900,
    engagementRate: 0.072,
    rateEur: 3_400,
    audienceClusters: ["bucharest_genz_music", "festival_goers", "bedroom_producers"],
    brandSafetyScore: 91,
    bioSummary: "Producătoare din București care, din camera ei, transformă sunetele de zi cu zi în beaturi. Ține seria săptămânală „sample this”.",
    avatarUrl: null,
  },
  {
    id: C.vladNocturn,
    agencyId: AGENCY_IDS.wave,
    handle: "@vlad.nocturn",
    fullName: "Vlad Mitrea",
    niche: "music",
    tone: "melancolic, cinematic, povești spuse noaptea târziu",
    followers: 612_400,
    avgViews: 141_300,
    engagementRate: 0.058,
    rateEur: 4_800,
    audienceClusters: ["bucharest_genz_music", "romanian_trap_fans", "nightlife_18_24", "festival_goers"],
    brandSafetyScore: 82,
    bioSummary: "Artist trap și lo-fi din București care postează fragmente din studio și montaje din plimbările nocturne cu mașina.",
    avatarUrl: null,
  },
  {
    id: C.ioanaZice,
    agencyId: AGENCY_IDS.wave,
    handle: "@ioana.zice",
    fullName: "Ioana Bărbulescu",
    niche: "comedy",
    tone: "sec, ironic, umor studențesc în care te regăsești",
    followers: 379_200,
    avgViews: 120_800,
    engagementRate: 0.091,
    rateEur: 3_400,
    audienceClusters: ["bucharest_genz_memes", "students_bucharest", "bucharest_genz_music"],
    brandSafetyScore: 84,
    bioSummary: "Scheciuri despre viața de student în București: cămine, examene și grupuri de chat care o iau razna.",
    avatarUrl: null,
  },
  {
    id: C.tudorGlumeste,
    agencyId: AGENCY_IDS.wave,
    handle: "@tudor.glumeste",
    fullName: "Tudor Neagu",
    niche: "comedy",
    tone: "haotic, gălăgios, energie de interviu pe stradă",
    followers: 291_500,
    avgViews: 88_400,
    engagementRate: 0.083,
    rateEur: 2_800,
    audienceClusters: ["bucharest_genz_memes", "nightlife_18_24", "standup_fans"],
    brandSafetyScore: 71,
    bioSummary: "Comediant de interviuri pe stradă care le pune necunoscuților din București întrebările pe care nu le pune nimeni altcineva.",
    avatarUrl: null,
  },
  {
    id: C.raduRespawn,
    agencyId: AGENCY_IDS.wave,
    handle: "@radu.respawn",
    fullName: "Radu Stoica",
    niche: "gaming_tech",
    tone: "hype, competitiv, explicații tech clare",
    followers: 258_900,
    avgViews: 74_200,
    engagementRate: 0.064,
    rateEur: 2_900,
    audienceClusters: ["pc_gamers_ro", "esports_fans", "iasi_students"],
    brandSafetyScore: 88,
    bioSummary: "Clutch-uri în FPS-uri, tururi de setup și review-uri tech sincere, din Iași.",
    avatarUrl: null,
  },
  {
    id: C.biancaBytes,
    agencyId: AGENCY_IDS.nova,
    handle: "@bianca.bytes",
    fullName: "Bianca Moldovan",
    niche: "gaming_tech",
    tone: "relaxat, tocilăresc, optimist",
    followers: 191_300,
    avgViews: 52_600,
    engagementRate: 0.069,
    rateEur: 2_100,
    audienceClusters: ["cozy_gamers", "tech_curious_women", "timisoara_students"],
    brandSafetyScore: 93,
    bioSummary: "Jocuri cozy, ASMR cu tastaturi și recomandări de tech la buget mic, din Timișoara.",
    avatarUrl: null,
  },
  {
    id: C.alexLifts,
    agencyId: AGENCY_IDS.wave,
    handle: "@alex.lifts.cluj",
    fullName: "Alexandra Rusu",
    niche: "fitness_sports",
    tone: "motivațional, direct, bazat pe știință",
    followers: 209_800,
    avgViews: 68_700,
    engagementRate: 0.081,
    rateEur: 2_600,
    audienceClusters: ["gym_goers_cluj", "running_community", "healthy_eating_ro"],
    brandSafetyScore: 95,
    bioSummary: "Antrenoare de forță din Cluj care dă sfaturi de antrenament bazate pe dovezi și postează vloguri de la clubul de alergare.",
    avatarUrl: null,
  },
  {
    id: C.sorinSprint,
    agencyId: AGENCY_IDS.nova,
    handle: "@sorin.sprint",
    fullName: "Sorin Damian",
    niche: "fitness_sports",
    tone: "competitiv, amuzant, de antrenor",
    followers: 148_700,
    avgViews: 40_900,
    engagementRate: 0.074,
    rateEur: 1_700,
    audienceClusters: ["running_community", "amateur_football", "constanta_outdoor"],
    brandSafetyScore: 90,
    bioSummary: "Fost sprinter la juniori din Constanța care arată exerciții, curse și antrenamente pe plajă.",
    avatarUrl: null,
  },
  {
    id: C.elizaGlowup,
    agencyId: AGENCY_IDS.wave,
    handle: "@eliza.glowup",
    fullName: "Eliza Munteanu",
    niche: "beauty_lifestyle",
    tone: "blând, sincer, axat pe rutină",
    followers: 331_400,
    avgViews: 95_800,
    engagementRate: 0.077,
    rateEur: 2_900,
    audienceClusters: ["beauty_genz_women", "skincare_beginners", "bucharest_lifestyle"],
    brandSafetyScore: 92,
    bioSummary: "Rutine sincere de skincare și teste între produse de drogerie și premium, pentru pielea sensibilă.",
    avatarUrl: null,
  },
  {
    id: C.dariaSkin,
    agencyId: AGENCY_IDS.wave,
    handle: "@daria.skinnotes",
    fullName: "Daria Popa",
    niche: "beauty_lifestyle",
    tone: "educativ, calm, pasionat de ingrediente",
    followers: 238_600,
    avgViews: 76_900,
    engagementRate: 0.086,
    rateEur: 2_200,
    audienceClusters: ["skincare_beginners", "ingredient_nerds", "beauty_genz_women"],
    brandSafetyScore: 94,
    bioSummary: "Studentă la Farmacie care explică ingredientele din skincare în cel mult 30 de secunde.",
    avatarUrl: null,
  },
  {
    id: C.miciCovrigi,
    agencyId: AGENCY_IDS.wave,
    handle: "@mici.si.covrigi",
    fullName: "Cosmin Barbu",
    niche: "food_street",
    tone: "amuzant, mereu flămând, review-uri fără filtru",
    followers: 352_700,
    avgViews: 131_200,
    engagementRate: 0.095,
    rateEur: 3_100,
    audienceClusters: ["street_food_lovers", "bucharest_foodies", "budget_students"],
    brandSafetyScore: 86,
    bioSummary: "Dă note street food-ului din București cu buget de student, de la mici la shaorma de la miezul nopții.",
    avatarUrl: null,
  },
  {
    id: C.iasiFood,
    agencyId: AGENCY_IDS.nova,
    handle: "@iasi.food.hunter",
    fullName: "Matei Grigore",
    niche: "food_street",
    tone: "cald, nostalgic, de erou local",
    followers: 179_900,
    avgViews: 62_800,
    engagementRate: 0.088,
    rateEur: 1_900,
    audienceClusters: ["street_food_lovers", "iasi_students", "moldova_region_foodies"],
    brandSafetyScore: 89,
    bioSummary: "Vânează cele mai bune locuri ieftine de mâncat din Iași, câte o plăcintă pe rând.",
    avatarUrl: null,
  },
  // ---- Nova's music roster (moved here from the seed for the Trotix campaign; identical in the DB) ----
  {
    id: C.nadiaVocals,
    agencyId: AGENCY_IDS.nova,
    handle: "@nadia.vocals",
    fullName: "Nadia Crăciun",
    niche: "music",
    tone: "cu suflet, șlefuit, cu căldura sinceră a unei surori mai mari",
    followers: 486_200,
    avgViews: 126_400,
    engagementRate: 0.063,
    rateEur: 3_900,
    audienceClusters: ["pop_rnb_listeners", "bucharest_genz_music", "singing_hobbyists", "festival_goers"],
    brandSafetyScore: 93,
    bioSummary:
      "Solistă pop și R&B care postează covere dintr-o singură dublă, armonii suprapuse și jurnale de compoziție din studioul de acasă. Publicul ei: mai ales tinere care cântă cu ea și îi cer piese.",
    avatarUrl: null,
  },
  {
    id: C.ediDrillro,
    agencyId: AGENCY_IDS.nova,
    handle: "@edi.drillro",
    fullName: "Eduard Manole",
    niche: "music",
    tone: "brut, provocator, punchline-uri de stradă",
    followers: 342_700,
    avgViews: 82_300,
    engagementRate: 0.057,
    rateEur: 2_900,
    audienceClusters: ["romanian_trap_fans", "drill_rap_fans", "constanta_18_24", "nightlife_18_24"],
    brandSafetyScore: 68,
    bioSummary:
      "Rapper drill din Constanța, cunoscut pentru freestyle-urile de vineri pe beaturi alese de fani și pentru culisele filmărilor de videoclipuri. Versuri tăioase și un public rap fidel, de 18–24 de ani.",
    avatarUrl: null,
  },
  {
    id: C.tomaVinyl,
    agencyId: AGENCY_IDS.nova,
    handle: "@toma.vinyl",
    fullName: "Toma Gheorghiu",
    niche: "music",
    tone: "relaxat, colecționar împătimit de viniluri, umor sec",
    followers: 208_300,
    avgViews: 49_900,
    engagementRate: 0.069,
    rateEur: 1_950,
    audienceClusters: ["vinyl_collectors", "house_techno_fans", "timisoara_students"],
    brandSafetyScore: 86,
    bioSummary:
      "Selector din Timișoara care scotocește prin vinilurile din talcioc și mixează disco românesc uitat în seturi electronice moderne. Atrage pasionați de muzică, studenți și obișnuiți ai cluburilor after-hours.",
    avatarUrl: null,
  },
];

/* ================================================================== */
/* Audience overlap edges (same agency only)                           */
/* ================================================================== */
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function edge(a: string, b: string, overlapPct: number): GraphEdge {
  const [source, target] = a < b ? [a, b] : [b, a];
  return { id: `${source}-${target}`, source, target, overlapPct };
}

/**
 * Hand-picked pairwise overlaps (fraction of the smaller audience that is shared).
 * NOTE: the 4 Wave music↔comedy pairs sit at 0.41–0.44 (above the generic 0.15–0.25 band):
 * all four creators share the `bucharest_genz_*` clusters. With the generic band the naive
 * 2 music + 2 comedy mix could reach at most a 0.31 mean overlap, not the pitched ≈0.42.
 */
export const MOCK_OVERLAPS: GraphEdge[] = [
  // ---- Wave Talent Lab (9 creators → 36 pairs) ----
  // music ↔ music
  edge(C.maraBeats, C.vladNocturn, 0.52),
  // music ↔ comedy (same Bucharest Gen-Z audience)
  edge(C.maraBeats, C.ioanaZice, 0.44),
  edge(C.maraBeats, C.tudorGlumeste, 0.42),
  edge(C.vladNocturn, C.ioanaZice, 0.41),
  edge(C.vladNocturn, C.tudorGlumeste, 0.43),
  // comedy ↔ comedy
  edge(C.ioanaZice, C.tudorGlumeste, 0.3),
  // music ↔ others
  edge(C.maraBeats, C.raduRespawn, 0.07),
  edge(C.maraBeats, C.alexLifts, 0.05),
  edge(C.maraBeats, C.elizaGlowup, 0.06),
  edge(C.maraBeats, C.dariaSkin, 0.05),
  edge(C.maraBeats, C.miciCovrigi, 0.11),
  edge(C.vladNocturn, C.raduRespawn, 0.08),
  edge(C.vladNocturn, C.alexLifts, 0.04),
  edge(C.vladNocturn, C.elizaGlowup, 0.07),
  edge(C.vladNocturn, C.dariaSkin, 0.06),
  edge(C.vladNocturn, C.miciCovrigi, 0.12),
  // comedy ↔ others
  edge(C.ioanaZice, C.raduRespawn, 0.09),
  edge(C.ioanaZice, C.alexLifts, 0.05),
  edge(C.ioanaZice, C.elizaGlowup, 0.08),
  edge(C.ioanaZice, C.dariaSkin, 0.07),
  edge(C.ioanaZice, C.miciCovrigi, 0.13),
  edge(C.tudorGlumeste, C.raduRespawn, 0.08),
  edge(C.tudorGlumeste, C.alexLifts, 0.06),
  edge(C.tudorGlumeste, C.elizaGlowup, 0.07),
  edge(C.tudorGlumeste, C.dariaSkin, 0.09),
  edge(C.tudorGlumeste, C.miciCovrigi, 0.1),
  // gaming ↔ fitness / beauty / food
  edge(C.raduRespawn, C.alexLifts, 0.04),
  edge(C.raduRespawn, C.elizaGlowup, 0.06),
  edge(C.raduRespawn, C.dariaSkin, 0.05),
  edge(C.raduRespawn, C.miciCovrigi, 0.09),
  // fitness ↔ beauty / food
  edge(C.alexLifts, C.elizaGlowup, 0.1),
  edge(C.alexLifts, C.dariaSkin, 0.09),
  edge(C.alexLifts, C.miciCovrigi, 0.12),
  // beauty ↔ beauty / food
  edge(C.elizaGlowup, C.dariaSkin, 0.45),
  edge(C.elizaGlowup, C.miciCovrigi, 0.09),
  edge(C.dariaSkin, C.miciCovrigi, 0.08),
  // ---- Nova Records (6 creators → 15 pairs) ----
  edge(C.biancaBytes, C.sorinSprint, 0.06),
  edge(C.biancaBytes, C.iasiFood, 0.1),
  edge(C.sorinSprint, C.iasiFood, 0.14),
  // Nova musicians (c…15–17). Same values the seed's keyed PRNG draws for these pairs, so the DB does not change.
  edge(C.nadiaVocals, C.ediDrillro, 0.51),
  edge(C.nadiaVocals, C.tomaVinyl, 0.399),
  edge(C.ediDrillro, C.tomaVinyl, 0.492),
  edge(C.biancaBytes, C.nadiaVocals, 0.043),
  edge(C.biancaBytes, C.ediDrillro, 0.087),
  edge(C.biancaBytes, C.tomaVinyl, 0.095),
  edge(C.sorinSprint, C.nadiaVocals, 0.058),
  edge(C.sorinSprint, C.ediDrillro, 0.058),
  edge(C.sorinSprint, C.tomaVinyl, 0.082),
  edge(C.iasiFood, C.nadiaVocals, 0.105),
  edge(C.iasiFood, C.ediDrillro, 0.133),
  edge(C.iasiFood, C.tomaVinyl, 0.106),
];

const CREATOR_INDEX = new Map(MOCK_CREATORS.map((c) => [c.id, c]));
const OVERLAP_INDEX = new Map(MOCK_OVERLAPS.map((e) => [pairKey(e.source, e.target), e.overlapPct]));

/** Overlap between two creators (0 when there is no edge, e.g. different agencies or same id). */
export function getOverlapPct(a: string, b: string): number {
  if (a === b) return 0;
  return OVERLAP_INDEX.get(pairKey(a, b)) ?? 0;
}

const round4 = (x: number) => Math.round(x * 1e4) / 1e4;

/* ================================================================== */
/* Unique Reach model (shared with P3 /api/match and the DB seed)      */
/* ================================================================== */
/**
 * Metrics for a creator mix. Shared formula — P3 (/api/match) and P5 (budget slider) MUST match:
 *
 *   totalCostEur  = Σ rateEur
 *   totalReach    = Σ followers
 *   uniqueReach   = round( max(0, Σ followers − Σ_{pairs a<b in mix} overlapPct(a,b) × min(f_a, f_b)) )
 *   avgOverlapPct = round4( mean overlapPct over ALL pairs in the mix )   (missing edge = 0; < 2 creators → 0)
 *   estViews      = round( Σ avgViews × uniqueReach / totalReach )        (totalReach = 0 → 0)
 *   cpvEur        = round4( totalCostEur / estViews )                      (estViews = 0 → 0)
 *
 * Ids are de-duplicated; unknown ids are ignored (so `creatorIds` echoes only known creators).
 * Safe for any subset: [] → all zeros, never NaN.
 */
export function computeMix(ids: readonly string[]): MixMetrics {
  const creators = [...new Set(ids)]
    .map((id) => CREATOR_INDEX.get(id))
    .filter((c): c is CreatorProfile => c !== undefined);

  let totalCostEur = 0;
  let totalReach = 0;
  let sumAvgViews = 0;
  for (const c of creators) {
    totalCostEur += c.rateEur;
    totalReach += c.followers;
    sumAvgViews += c.avgViews;
  }

  let overlapLoss = 0;
  let overlapSum = 0;
  let pairs = 0;
  for (let i = 0; i < creators.length; i++) {
    for (let j = i + 1; j < creators.length; j++) {
      const a = creators[i];
      const b = creators[j];
      const o = getOverlapPct(a.id, b.id);
      overlapLoss += o * Math.min(a.followers, b.followers);
      overlapSum += o;
      pairs++;
    }
  }

  const uniqueReach = Math.round(Math.max(0, totalReach - overlapLoss));
  const estViews = totalReach > 0 ? Math.round((sumAvgViews * uniqueReach) / totalReach) : 0;

  return {
    creatorIds: creators.map((c) => c.id),
    totalCostEur,
    totalReach,
    uniqueReach,
    avgOverlapPct: pairs > 0 ? round4(overlapSum / pairs) : 0,
    estViews,
    cpvEur: estViews > 0 ? round4(totalCostEur / estViews) : 0,
  };
}

/**
 * Per-creator share of a mix's unique reach (used for CampaignCreator.uniqueReachEst):
 *   f_i − ½ Σ_{j in mix, j≠i} overlapPct(i,j) × min(f_i, f_j)
 * (each pair's shared audience is split evenly, so the shares sum to the mix's uniqueReach ± rounding).
 */
export function computeCreatorUniqueReach(creatorId: string, mixIds: readonly string[]): number {
  const me = CREATOR_INDEX.get(creatorId);
  if (!me) return 0;
  let loss = 0;
  for (const id of new Set(mixIds)) {
    const other = CREATOR_INDEX.get(id);
    if (!other || other.id === me.id) continue;
    loss += 0.5 * getOverlapPct(me.id, other.id) * Math.min(me.followers, other.followers);
  }
  return Math.round(Math.max(0, me.followers - loss));
}

/**
 * Builds an OverlapGraphData from mock creators: nodes = nodeIds ∪ naiveIds ∪ optimizedIds,
 * edges = every MOCK_OVERLAPS edge between two nodes,
 * savingsPct = round4(optimized.uniqueReach / naive.uniqueReach − 1)  (naive = 0 → 0).
 */
export function buildOverlapGraph(
  nodeIds: readonly string[],
  naiveIds: readonly string[],
  optimizedIds: readonly string[],
): OverlapGraphData {
  const naive = new Set(naiveIds);
  const optimized = new Set(optimizedIds);
  const ids = [...new Set([...nodeIds, ...naiveIds, ...optimizedIds])].filter((id) => CREATOR_INDEX.has(id));
  const idSet = new Set(ids);

  const nodes: GraphNode[] = ids.map((id) => {
    const c = CREATOR_INDEX.get(id) as CreatorProfile;
    return {
      id: c.id,
      label: c.handle,
      niche: c.niche,
      followers: c.followers,
      rateEur: c.rateEur,
      selectedNaive: naive.has(c.id),
      selectedOptimized: optimized.has(c.id),
    };
  });
  const edges = MOCK_OVERLAPS.filter((e) => idSet.has(e.source) && idSet.has(e.target));
  const naiveMix = computeMix(naiveIds);
  const optimizedMix = computeMix(optimizedIds);
  const savingsPct = naiveMix.uniqueReach > 0 ? round4(optimizedMix.uniqueReach / naiveMix.uniqueReach - 1) : 0;

  return { nodes, edges, naiveMix, optimizedMix, savingsPct };
}

/* ================================================================== */
/* Briefs                                                             */
/* ================================================================== */
export const MOCK_BRIEF_VOLTZ: BriefExtracted = {
  brandName: "VOLTZ Energy",
  industry: "Băuturi — energizante",
  budgetEur: 15_000,
  objective:
    "Lansarea VOLTZ Zero (fără zahăr) pentru Gen-Z din orașele României: maximizarea reach-ului unic și a numărului de tineri care îl încearcă pentru prima dată în sesiunea de iarnă.",
  targetAudience:
    "18–24 de ani, mediul urban (București, Cluj, Iași, Timișoara): studenți și tineri profesioniști pasionați de muzică, gaming, fitness și street food. Fără targetare sub 18 ani.",
  mandatoryMessages: [
    "VOLTZ Zero — zero zahăr, energie full",
    "Menționează VOLTZ Zero în primele 5 secunde",
    "Arată doza cu logo-ul spre cameră cel puțin 2 secunde",
    "Mesaj de consum responsabil: nu este recomandat copiilor sub 18 ani, femeilor însărcinate sau persoanelor sensibile la cafeină",
    "#VOLTZZero",
  ],
  forbiddenTopics: [
    "Amestecarea energizantelor cu alcool",
    "Condusul, cascadoriile extreme sau challenge-urile periculoase",
    "Afirmații că VOLTZ înlocuiește somnul, mâncarea sau sfatul medicului",
    "Scene la școală sau persoane care par să aibă sub 18 ani",
    "Consumul a mai mult de o doză în fața camerei",
  ],
  competitorBrands: ["Thunder Rush", "RedPeak"],
  deadline: "2027-01-20",
  brandUrl: "https://voltz-energy.example",
};

export const MOCK_BRIEF_LUMINA: BriefExtracted = {
  brandName: "Lumina Skin",
  industry: "Frumusețe — skincare",
  budgetEur: 9_000,
  objective:
    "Lansarea Lumina Glow Serum (niacinamidă 10%) și câștigarea credibilității în fața începătorilor în skincare, prin rutine sincere în loc de imagini înainte/după filtrate.",
  targetAudience: "20–32 de ani, mediul urban din România: femei și bărbați curioși de skincare, cu ten sensibil sau mixt.",
  mandatoryMessages: [
    "Testat dermatologic",
    "Fără parfum (fragrance-free)",
    "Rezultate vizibile în 4 săptămâni de utilizare zilnică",
    "#LuminaGlow",
  ],
  forbiddenTopics: [
    "Afirmații medicale sau curative (tratarea acneei, eczemei, rozaceei)",
    "Imagini înainte/după filtrate sau editate",
    "Numirea sau compararea produselor concurente",
    "Expunerea la soare fără SPF",
  ],
  competitorBrands: ["Glowé", "DermaPure"],
  deadline: "2027-02-14",
  brandUrl: "https://lumina-skin.example",
};

/** Trotix (fictional e-scooter sharing) — Nova Records' demo campaign. */
export const MOCK_BRIEF_TROTIX: BriefExtracted = {
  brandName: "Trotix",
  industry: "Mobilitate — trotinete electrice partajate",
  budgetEur: 10_000,
  objective:
    "Lansarea Trotix în Iași, Timișoara și Constanța înainte de semestrul de primăvară: prima cursă pentru fiecare student, iar mersul în siguranță să fie regula încă din prima zi.",
  targetAudience: "18–26 de ani, studenți și tineri profesioniști din Iași, Timișoara și Constanța. Fără utilizatori sub 18 ani.",
  mandatoryMessages: [
    "Cască pe cap în fiecare cadru pe trotinetă",
    "Prima cursă gratuită cu codul CAMPUS",
    "Parchezi doar în zonele marcate din aplicație",
    "#TrotixRide",
  ],
  forbiddenTopics: [
    "Mersul pe trotuar sau prin zonele pietonale",
    "Alcoolul sau mersul pe trotinetă după ce ai băut",
    "Două persoane pe aceeași trotinetă",
    "Folosirea telefonului în timpul mersului",
    "Persoane care par să aibă sub 18 ani pe trotinetă",
  ],
  competitorBrands: ["ScootRo", "Volta Go"],
  deadline: "2027-03-01",
  brandUrl: "https://trotix.example",
};

/* ================================================================== */
/* Brand risk (Exa) reports                                           */
/* ================================================================== */
export const MOCK_RISK_VOLTZ: BrandRiskReport = {
  score: 38,
  riskLevel: "medium",
  summary:
    "Risc moderat, generat de categoria energizantelor, nu de brandul în sine. Expunerea principală: percepția de marketing către minori și mesajele mai vechi de tip „sari peste somn”. Se atenuează cu o încadrare 18+, fără scene la școală sau nopți albe și cu un mesaj de consum responsabil în fiecare video.",
  redFlags: [
    "Categorie aflată în atenția autorităților: băuturile cu conținut ridicat de cafeină nu pot fi vândute persoanelor sub 18 ani în România, iar publicul Gen-Z de pe TikTok include minori.",
    "În iunie 2026, val de reacții pe un forum studențesc după o postare din sesiune care sugera că VOLTZ te ajută să sari peste somn (≈1,2k comentarii, majoritatea negative).",
    "Concurentul Thunder Rush derulează campanii masive cu creatori din aceleași nișe — verificați dacă creatorii au conflicte recente de exclusivitate.",
  ],
  positiveSignals: [
    "Noua rețetă fără zahăr VOLTZ Zero a fost primită pozitiv de creatorii de fitness și sănătate.",
    "Nicio retragere de produs, niciun incident de siguranță alimentară și niciun litigiu în ultimele 24 de luni.",
    "Sponsorizarea ligii universitare de esports a generat reacții în mare parte pozitive.",
  ],
  sources: [
    {
      title: "Energizantele și minorii: ce înseamnă regulile de vânzare pentru branduri",
      url: "https://www.consumator-azi.example/energizante-minori-reguli",
      publishedAt: "2026-10-03",
      sentiment: "negative",
    },
    {
      title: "Thread: „VOLTZ ne încurajează să nu dormim în sesiune?”",
      url: "https://forum.studentesc.example/t/voltz-sesiune-campanie",
      publishedAt: "2026-06-21",
      sentiment: "negative",
    },
    {
      title: "VOLTZ Zero: sugar-free relaunch lands well with the fitness community",
      url: "https://www.retailpulse.example/ro/voltz-zero-relaunch",
      publishedAt: "2026-11-18",
      sentiment: "positive",
    },
    {
      title: "VOLTZ devine sponsor al unei ligi universitare de esports",
      url: "https://www.esports-ro.example/stiri/voltz-liga-universitara",
      publishedAt: "2026-09-09",
      sentiment: "positive",
    },
    {
      title: "Romanian energy-drink market grows 9% year on year",
      url: "https://www.bizdaily.example/energy-drinks-market-2026",
      publishedAt: "2026-08-14",
      sentiment: "neutral",
    },
  ],
};

export const MOCK_RISK_LUMINA: BrandRiskReport = {
  score: 12,
  riskLevel: "low",
  summary:
    "Risc scăzut. Brand românesc tânăr de skincare, cu recenzii pozitive și fără probleme de reglementare; singurele minusuri sunt câteva plângeri minore despre termenele de livrare din magazinul online.",
  redFlags: ["Câteva recenzii din noiembrie 2026 menționează întârzieri de 5–7 zile la livrările din magazinul online."],
  positiveSignals: [
    "Gama testată dermatologic, fără parfum, e lăudată de creatorii care fac educație despre skincare.",
    "Notă medie de 4,6/5 din peste 1.800 de recenzii pe marketplace-uri.",
    "Niciun avertisment pentru afirmații înșelătoare și nicio retragere de produs.",
  ],
  sources: [
    {
      title: "Lumina Skin Glow Serum review: niacinamide fără parfum, testat 4 săptămâni",
      url: "https://www.frumusete-reala.example/review/lumina-glow-serum",
      publishedAt: "2026-11-27",
      sentiment: "positive",
    },
    {
      title: "Indie skincare brands to watch in Romania",
      url: "https://www.beautybiz-cee.example/indie-skincare-romania",
      publishedAt: "2026-09-30",
      sentiment: "positive",
    },
    {
      title: "Lumina Skin — customer reviews (delivery)",
      url: "https://www.reviewhub.example/ro/lumina-skin",
      publishedAt: "2026-11-12",
      sentiment: "neutral",
    },
  ],
};

export const MOCK_RISK_TROTIX: BrandRiskReport = {
  score: 22,
  riskLevel: "low",
  summary:
    "Risc scăzut. Startup românesc tânăr de trotinete partajate, cu un istoric curat. Expunerea ține de categorie (siguranța utilizatorilor, trotinete parcate pe trotuar); arătați casca și zonele de parcare marcate în fiecare video.",
  redFlags: [
    "Categorie sub lupa autorităților: în noiembrie 2026, consiliul local din Iași a dezbătut amenzi pentru trotinetele partajate parcate pe trotuar.",
    "Câteva recenzii din app store menționează schimburi lente de baterii noaptea târziu.",
  ],
  positiveSignals: [
    "Niciun raport de accident grav, nicio retragere și niciun litigiu.",
    "Proiectul-pilot de închiriere de căști cu o universitate din Timișoara a fost prezentat pozitiv de presa studențească.",
    "Notă de 4,5/5 în aplicație, din peste 2.300 de recenzii.",
  ],
  sources: [
    {
      title: "Trotinetele partajate și parcarea pe trotuar: ce propune consiliul local",
      url: "https://www.iasi-oras.example/stiri/trotinete-parcare-trotuar",
      publishedAt: "2026-11-21",
      sentiment: "neutral",
    },
    {
      title: "Trotix lansează căști la închiriere pentru studenți",
      url: "https://www.campus-timisoara.example/trotix-casti-studenti",
      publishedAt: "2026-10-08",
      sentiment: "positive",
    },
    {
      title: "Trotix — app reviews",
      url: "https://www.reviewhub.example/ro/trotix",
      publishedAt: "2026-12-01",
      sentiment: "positive",
    },
  ],
};

/** Cached Safe Fallback for POST /api/brief { demoKey } (BriefRequestSchema). */
export const MOCK_BRIEF_BY_DEMO_KEY: Record<NonNullable<BriefRequest["demoKey"]>, { brief: BriefExtracted; risk: BrandRiskReport }> = {
  energy_drink: { brief: MOCK_BRIEF_VOLTZ, risk: MOCK_RISK_VOLTZ },
  lumina_skin: { brief: MOCK_BRIEF_LUMINA, risk: MOCK_RISK_LUMINA },
};

/* ================================================================== */
/* Overlap graphs (React Flow)                                        */
/* ================================================================== */
/** VOLTZ naive mix: the 4 biggest Bucharest Gen-Z music + comedy creators (≈0.42 mean overlap). */
export const VOLTZ_NAIVE_IDS = [C.maraBeats, C.vladNocturn, C.ioanaZice, C.tudorGlumeste] as const;
/** VOLTZ optimized mix: music + gaming_tech + fitness_sports + food_street (≈0.08 mean overlap). */
export const VOLTZ_OPTIMIZED_IDS = [C.maraBeats, C.raduRespawn, C.alexLifts, C.miciCovrigi] as const;

export const MOCK_GRAPH_VOLTZ: OverlapGraphData = buildOverlapGraph(
  [C.maraBeats, C.vladNocturn, C.ioanaZice, C.tudorGlumeste, C.raduRespawn, C.alexLifts, C.elizaGlowup, C.miciCovrigi],
  VOLTZ_NAIVE_IDS,
  VOLTZ_OPTIMIZED_IDS,
);

/** Lumina: naive = both beauty creators + a comedian; optimized = beauty + fitness + comedy. */
export const LUMINA_NAIVE_IDS = [C.elizaGlowup, C.dariaSkin, C.tudorGlumeste] as const;
export const LUMINA_OPTIMIZED_IDS = [C.elizaGlowup, C.alexLifts, C.ioanaZice] as const;

export const MOCK_GRAPH_LUMINA: OverlapGraphData = buildOverlapGraph(
  [C.elizaGlowup, C.dariaSkin, C.tudorGlumeste, C.alexLifts, C.ioanaZice],
  LUMINA_NAIVE_IDS,
  LUMINA_OPTIMIZED_IDS,
);

/**
 * Trotix (Nova): naive = the label's 3 biggest musicians (≈0.47 mean overlap, same pop/rap audience);
 * optimized = keep the headliner @nadia.vocals + one creator each in gaming, fitness and street food (≈0.08).
 */
export const TROTIX_NAIVE_IDS = [C.nadiaVocals, C.ediDrillro, C.tomaVinyl] as const;
export const TROTIX_OPTIMIZED_IDS = [C.nadiaVocals, C.biancaBytes, C.sorinSprint, C.iasiFood] as const;

export const MOCK_GRAPH_TROTIX: OverlapGraphData = buildOverlapGraph(
  [C.nadiaVocals, C.ediDrillro, C.tomaVinyl, C.biancaBytes, C.sorinSprint, C.iasiFood],
  TROTIX_NAIVE_IDS,
  TROTIX_OPTIMIZED_IDS,
);

/* ================================================================== */
/* TikTok concepts (AI-generated → always carry AI_LABEL)              */
/* ================================================================== */
function concept(
  n: number,
  creatorId: string,
  title: string,
  hook0to3s: string,
  scriptBeats: ScriptBeat[],
  cta: string,
): TikTokConcept {
  return { id: `concept-${n}`, creatorId, title, hook0to3s, scriptBeats, cta, aiLabel: AI_LABEL };
}

const VOLTZ_CTA_TAGS = "#VOLTZZero #ad #parteneriat";

export const MOCK_CONCEPTS_VOLTZ: TikTokConcept[] = [
  // ---- @mara.beats (music) ----
  concept(1, C.maraBeats, "Beat din sunetul dozei", "Pot face un beat DOAR din sunetul unei doze? Watch this.", [
    { sec: "0-3", action: "Close-up: Mara deschide doza VOLTZ Zero lângă microfon. Overlay „#ad #parteneriat”.", voiceover: "Pot face un beat doar din sunetul ăsta? Watch this." },
    { sec: "3-8", action: "Sample-uiește „pssst”-ul și tap-urile pe doză, le pune pe pad-uri.", voiceover: "Pssst-ul devine hi-hat, tap-ul pe doză devine kick." },
    { sec: "8-15", action: "Timelapse în studio: bass și synth peste loop.", voiceover: "Sesiune lungă, zero zahăr, energie full." },
    { sec: "15-22", action: "Drop-ul pornește; doza cu logo-ul spre cameră, 3 secunde în cadru.", voiceover: "VOLTZ Zero — zero zahăr, energie full." },
    { sec: "22-26", action: "End card: sunetul e disponibil pentru duet + mențiune 18+.", voiceover: "Sunetul e al vostru. Arătați-mi ce faceți cu el." },
  ], `Fă duet cu sunetul meu ${VOLTZ_CTA_TAGS}`),
  concept(2, C.maraBeats, "Studio POV: deadline în 20 de minute", "POV: ai 20 de minute să termini un beat și artistul e deja în hol.", [
    { sec: "0-3", action: "Ceas pe ecran 19:40, Mara intră în studio în grabă. Overlay „#ad #parteneriat”.", voiceover: "Douăzeci de minute. Un beat. Zero panică. Ok, puțină panică." },
    { sec: "3-9", action: "Ia o doză VOLTZ Zero din mini-frigider, logo spre cameră.", voiceover: "VOLTZ Zero, zero zahăr — focus mode on." },
    { sec: "9-18", action: "Montaj rapid: drums, melodie, mix; ceasul accelerează.", voiceover: "Kick, snare, o melodie care-ți rămâne în cap…" },
    { sec: "18-24", action: "Artistul intră, ascultă și dă din cap. Mara ridică doza.", voiceover: "Și gata. Energie full până la ultimul bar." },
  ], `Tu ce termini azi pe ultima sută? ${VOLTZ_CTA_TAGS}`),
  concept(3, C.maraBeats, "Finish my beat — duet challenge", "Vă las jumătate de beat. Cine îl termină cel mai bine intră în următorul meu video.", [
    { sec: "0-3", action: "Mara pe scaun, căști pe gât, doza VOLTZ Zero pe consolă. Overlay „#ad #parteneriat”.", voiceover: "Vă las jumătate de beat. Voi îl terminați." },
    { sec: "3-10", action: "Cântă loop-ul de 8 bare; waveform animat pe ecran.", voiceover: "Opt bare, făcute cu sunete din doza asta." },
    { sec: "10-16", action: "Arată doza: „VOLTZ Zero — zero zahăr, energie full”.", voiceover: "VOLTZ Zero mă ține în flow, fără zahăr." },
    { sec: "16-22", action: "Text: „Duet + #VOLTZZero” și regulile challenge-ului (18+).", voiceover: "Duet, hashtag, și cel mai tare remix apare la mine pe pagină." },
  ], `Duet cu #FinishMyBeat ${VOLTZ_CTA_TAGS}`),

  // ---- @radu.respawn (gaming_tech) ----
  concept(4, C.raduRespawn, "Clutch 1v4 cu VOLTZ Zero", "1v4, ultima rundă. Mâinile tremură. Hai să vedem.", [
    { sec: "0-3", action: "Facecam + gameplay: 1v4, scorul 12-12. Overlay „#ad #parteneriat”.", voiceover: "Unu la patru, ultima rundă. Hai să vedem." },
    { sec: "3-6", action: "Radu ia o gură din VOLTZ Zero, doza cu logo spre cameră.", voiceover: "VOLTZ Zero, zero zahăr. Focus." },
    { sec: "6-16", action: "Gameplay: trei kill-uri rapide, slow-mo la ultimul.", voiceover: "Unu… doi… trei… și ULTIMUL!" },
    { sec: "16-22", action: "Reacție în cameră, doza pe birou, nicio altă băutură în cadru.", voiceover: "VOLTZ Zero — zero zahăr, energie full. Gg." },
  ], `Arată-mi cel mai tare clutch al tău ${VOLTZ_CTA_TAGS}`),
  concept(5, C.raduRespawn, "Setup tour în 20 de secunde", "Am un setup de 3.000 de lei, dar piesa mea preferată e asta.", [
    { sec: "0-3", action: "Cameră pe birou, zoom pe doza VOLTZ Zero. Overlay „#ad #parteneriat”.", voiceover: "Setup de trei mii de lei, dar piesa preferată e asta." },
    { sec: "3-10", action: "Pan rapid: monitor, tastatură, mouse, căști — cu prețuri pe ecran.", voiceover: "Monitor 240 Hz, tastatură custom, căști wireless…" },
    { sec: "10-16", action: "Revine la doză, logo spre cameră; text „zero zahăr”.", voiceover: "…și VOLTZ Zero: zero zahăr, energie full pentru ranked." },
    { sec: "16-20", action: "End card cu mențiunea 18+ și consum responsabil.", voiceover: "Lăsați setup-ul vostru în comentarii." },
  ], `Rate my setup 1-10 ${VOLTZ_CTA_TAGS}`),
  concept(6, C.raduRespawn, "Tech myth-busting: «mai mult FPS = mai bun»", "Mai mulți FPS te fac mai bun? Am testat 7 zile.", [
    { sec: "0-3", action: "Split screen 60 vs 240 FPS. Overlay „#ad #parteneriat”.", voiceover: "Mai mulți FPS te fac mai bun? Am testat șapte zile." },
    { sec: "3-10", action: "Grafice cu aim-ul zilnic; doza VOLTZ Zero pe birou.", voiceover: "Ziua unu vs ziua șapte — uitați-vă la reaction time." },
    { sec: "10-16", action: "Radu explică rezultatul, deschide un VOLTZ Zero.", voiceover: "Hardware-ul ajută, dar focusul face diferența. Și da, zero zahăr." },
    { sec: "16-21", action: "Verdict pe ecran + întrebare pentru comentarii.", voiceover: "VOLTZ Zero — energie full. Voi pe ce FPS jucați?" },
  ], `Spune-mi FPS-ul tău în comentarii ${VOLTZ_CTA_TAGS}`),

  // ---- @alex.lifts.cluj (fitness_sports) ----
  concept(7, C.alexLifts, "Leg day: ce am în geantă", "Leg day la 7 dimineața. Ce am în geantă ca să nu renunț.", [
    { sec: "0-3", action: "Alexandra deschide geanta de sală în vestiar. Overlay „#ad #parteneriat”.", voiceover: "Leg day la șapte dimineața. Ce am în geantă?" },
    { sec: "3-9", action: "Scoate: centură, magneziu, sticlă de apă, doza VOLTZ Zero.", voiceover: "Centură, magneziu, apă… și VOLTZ Zero, zero zahăr." },
    { sec: "9-17", action: "Montaj genuflexiuni; doza pe bancă, logo spre cameră.", voiceover: "Nu înlocuiește somnul sau mâncarea — doar un boost înainte de set." },
    { sec: "17-23", action: "Ultimul set, high-five cu partenera de antrenament.", voiceover: "VOLTZ Zero — zero zahăr, energie full. 18+, consum responsabil." },
  ], `Tu ce ai în geanta de sală? ${VOLTZ_CTA_TAGS}`),
  concept(8, C.alexLifts, "Run club Cluj: km 5 din 10", "Km 5 din 10, și grupul începe să cedeze.", [
    { sec: "0-3", action: "Run club pe malul Someșului, grupul gâfâie. Overlay „#ad #parteneriat”.", voiceover: "Kilometrul cinci din zece. Grupul începe să cedeze." },
    { sec: "3-9", action: "Pauză scurtă la punct de hidratare: apă și VOLTZ Zero.", voiceover: "Apă întâi. Apoi VOLTZ Zero — zero zahăr." },
    { sec: "9-16", action: "Grupul pornește din nou, cadre drone-style.", voiceover: "Ritm constant, fără eroi. Terminăm împreună." },
    { sec: "16-22", action: "Finish line, poză de grup, doza în mână cu logo vizibil.", voiceover: "VOLTZ Zero — zero zahăr, energie full. Vii duminică?" },
  ], `Tag-uiește-ți partenerul de alergat ${VOLTZ_CTA_TAGS}`),
  concept(9, C.alexLifts, "Myth vs fact: energizantele", "„Energizantele sunt doar zahăr.” Myth sau fact?", [
    { sec: "0-3", action: "Alexandra cu două cartonașe: MYTH / FACT. Overlay „#ad #parteneriat”.", voiceover: "„Energizantele sunt doar zahăr.” Myth sau fact?" },
    { sec: "3-10", action: "Întoarce doza VOLTZ Zero și arată eticheta nutrițională.", voiceover: "La VOLTZ Zero: zero zahăr. Deci… myth." },
    { sec: "10-17", action: "Text pe ecran: „Nu e recomandat sub 18 ani, femeilor însărcinate sau persoanelor sensibile la cafeină”.", voiceover: "Dar cafeina rămâne cafeină: maxim o doză, nu înlocuiește somnul." },
    { sec: "17-22", action: "Ridică doza spre cameră.", voiceover: "VOLTZ Zero — zero zahăr, energie full. Smart, nu extrem." },
  ], `Ce alt mit vrei să verific? ${VOLTZ_CTA_TAGS}`),

  // ---- @mici.si.covrigi (food_street) ----
  concept(10, C.miciCovrigi, "Tur de street food cu 50 de lei", "Am 50 de lei și o seară în Centrul Vechi. Cât de bine pot mânca?", [
    { sec: "0-3", action: "Cosmin ține o bancnotă de 50 lei în fața camerei. Overlay „#ad #parteneriat”.", voiceover: "Cincizeci de lei și o seară. Cât de bine pot mânca?" },
    { sec: "3-10", action: "Stop 1: covrigi calzi; stop 2: mici; contor de buget pe ecran.", voiceover: "Covrigi: 6 lei. Mici: 18 lei. Mai avem bani!" },
    { sec: "10-16", action: "Stop 3: ia un VOLTZ Zero de la chioșc, logo spre cameră.", voiceover: "Pauză de energie: VOLTZ Zero, zero zahăr." },
    { sec: "16-22", action: "Stop final: papanași la împărțit; contorul arată 2 lei rest.", voiceover: "Doi lei rest. Misiune îndeplinită." },
    { sec: "22-25", action: "Rating final pe ecran, doza VOLTZ Zero în cadru.", voiceover: "VOLTZ Zero — zero zahăr, energie full. Unde mergem data viitoare?" },
  ], `Lasă-mi un loc pentru următorul tur ${VOLTZ_CTA_TAGS}`),
  concept(11, C.miciCovrigi, "Rating: combo-urile voastre ciudate", "Mici cu… VOLTZ Zero? Testez combo-urile din comentarii.", [
    { sec: "0-3", action: "Screenshot cu comentariul „mici + VOLTZ Zero”. Overlay „#ad #parteneriat”.", voiceover: "Mici cu VOLTZ Zero? Voi ați cerut, eu testez." },
    { sec: "3-10", action: "Gustă combo-ul, reacție exagerată.", voiceover: "Hmm… stai. Merge?! Merge." },
    { sec: "10-16", action: "Combo 2: shaorma + VOLTZ Zero; scor pe ecran.", voiceover: "Zero zahăr, deci nu se bate cap în cap cu usturoiul." },
    { sec: "16-22", action: "Tier list final cu doza VOLTZ Zero pe locul 1.", voiceover: "VOLTZ Zero — zero zahăr, energie full. Următorul combo?" },
  ], `Scrie combo-ul tău și îl testez ${VOLTZ_CTA_TAGS}`),
  concept(12, C.miciCovrigi, "Food truck-ul cu coadă de 40 de minute", "Food truck-ul ăsta are coadă de 40 de minute. Merită?", [
    { sec: "0-3", action: "Timelapse cu coada la food truck. Overlay „#ad #parteneriat”.", voiceover: "Patruzeci de minute la coadă. Merită?" },
    { sec: "3-9", action: "În coadă, Cosmin scoate un VOLTZ Zero din rucsac, logo vizibil.", voiceover: "Ca să supraviețuiesc cozii: VOLTZ Zero, zero zahăr." },
    { sec: "9-17", action: "Primește burgerul, prima mușcătură în slow-mo.", voiceover: "Momentul adevărului…" },
    { sec: "17-23", action: "Verdict pe ecran: 9/10; doza în mână.", voiceover: "Merită. Și VOLTZ Zero — zero zahăr, energie full." },
  ], `Ce food truck să testez data viitoare? ${VOLTZ_CTA_TAGS}`),
];

const LUMINA_CTA_TAGS = "#LuminaGlow #ad #parteneriat";

/** Lumina Skin concepts — 1 per optimized creator (pitch preview). */
export const MOCK_CONCEPTS_LUMINA: TikTokConcept[] = [
  concept(13, C.elizaGlowup, "4 săptămâni cu Glow Serum, fără filtre", "Am pielea sensibilă și am folosit serul ăsta 4 săptămâni. Fără filtre.", [
    { sec: "0-3", action: "Close-up pe fața Elizei, lumină naturală, fără filtru. Overlay „#ad #parteneriat”.", voiceover: "Piele sensibilă, patru săptămâni, zero filtre." },
    { sec: "3-10", action: "Arată flaconul Lumina Glow Serum și eticheta.", voiceover: "Niacinamidă 10%, fără parfum, testat dermatologic." },
    { sec: "10-18", action: "Rutina de seară în 3 pași, ritm calm.", voiceover: "Curățare, ser, cremă. Atât." },
    { sec: "18-24", action: "Clip din săptămâna 1 vs săptămâna 4, aceeași lumină.", voiceover: "Rezultate vizibile în patru săptămâni de utilizare zilnică." },
  ], `Întreabă-mă orice despre rutină ${LUMINA_CTA_TAGS}`),
  concept(14, C.alexLifts, "Skincare post-workout în 60 de secunde", "Transpirație + piele sensibilă = dezastru? Nu neapărat.", [
    { sec: "0-3", action: "Alexandra după antrenament, prosop pe umăr. Overlay „#ad #parteneriat”.", voiceover: "Transpirație plus piele sensibilă? Nu e neapărat dezastru." },
    { sec: "3-10", action: "În vestiar: curățare rapidă, apoi Lumina Glow Serum.", voiceover: "Curăț, aplic serul — fără parfum, deci nu mă înțeapă." },
    { sec: "10-16", action: "Cremă cu SPF înainte să iasă afară.", voiceover: "Și SPF, mereu, chiar și iarna." },
    { sec: "16-22", action: "Iese din sală, flaconul în geantă, logo vizibil.", voiceover: "Testat dermatologic, gata în 60 de secunde." },
  ], `Tu ai rutină după sală? ${LUMINA_CTA_TAGS}`),
  concept(15, C.ioanaZice, "Colega de cameră vs. rutina mea", "Colega mea de cameră crede că serul meu e „apă scumpă”.", [
    { sec: "0-3", action: "Ioana în cămin, colega ține flaconul suspicioasă. Overlay „#ad #parteneriat”.", voiceover: "Colega mea crede că serul ăsta e apă scumpă." },
    { sec: "3-10", action: "Ioana citește eticheta teatral, ca la tribunal.", voiceover: "Doamna judecător: niacinamidă 10%, fără parfum, testat dermatologic." },
    { sec: "10-17", action: "Montaj „4 săptămâni mai târziu”: colega își fură pe ascuns serul.", voiceover: "Patru săptămâni mai târziu… cine folosește apa scumpă acum?" },
    { sec: "17-22", action: "Amândouă în cadru, flaconul la mijloc.", voiceover: "Lumina Glow Serum. Rezultate vizibile în patru săptămâni." },
  ], `Tag-uiește colega de cameră ${LUMINA_CTA_TAGS}`),
];

const TROTIX_CTA_TAGS = "#TrotixRide #ad #parteneriat";

/** Trotix concepts — 1 per optimized creator (pitch preview). Helmet on, marked parking, no phone while riding. */
export const MOCK_CONCEPTS_TROTIX: TikTokConcept[] = [
  concept(16, C.nadiaVocals, "Repetiție la 10 minute distanță", "Repetiția începe în 10 minute și eu sunt la celălalt capăt al orașului.", [
    { sec: "0-3", action: "Nadia iese din cămin cu husa de microfon, ceas pe ecran 18:50. Overlay „#ad #parteneriat”.", voiceover: "Repetiția începe în zece minute. Eu sunt la celălalt capăt al orașului." },
    { sec: "3-9", action: "Deblochează o trotinetă Trotix în aplicație, își pune casca. Text: codul CAMPUS.", voiceover: "Prima cursă e gratuită cu codul CAMPUS. Casca, mereu." },
    { sec: "9-16", action: "Cadre filmate de o prietenă: pistă de biciclete, Nadia cu ambele mâini pe ghidon.", voiceover: "Pe pistă, nu pe trotuar." },
    { sec: "16-24", action: "Parchează în zona marcată, intră în sală și cântă primul vers.", voiceover: "Parcat în zona marcată. 18:59. Am ajuns." },
  ], `Ce piesă cânt data viitoare? ${TROTIX_CTA_TAGS}`),
  concept(17, C.biancaBytes, "De la cămin la LAN party în 9 minute", "Am un LAN party la 3 km și un rucsac cu laptop de gaming. Hai să vedem.", [
    { sec: "0-3", action: "Bianca își face rucsacul cu laptopul și mouse-ul. Overlay „#ad #parteneriat”.", voiceover: "LAN party la trei kilometri, rucsac cu tot setup-ul." },
    { sec: "3-9", action: "Pornește o trotinetă Trotix din aplicație; telefonul intră în buzunar. Casca pe cap.", voiceover: "Telefonul în buzunar, casca pe cap, prima cursă gratuită cu CAMPUS." },
    { sec: "9-15", action: "Timelapse pe pista de biciclete, cronometru pe ecran.", voiceover: "Nouă minute. Fără autobuz, fără parcare." },
    { sec: "15-21", action: "Parchează în zona marcată, intră și conectează laptopul.", voiceover: "Parcat corect, loguit la timp. GG." },
  ], `Cât faci tu până la LAN? ${TROTIX_CTA_TAGS}`),
  concept(18, C.sorinSprint, "Încălzire pe roți, nu în trafic", "Antrenorul zice: încălzirea începe de acasă. Am interpretat-o liber.", [
    { sec: "0-3", action: "Sorin în echipament de alergare, lângă stație Trotix. Overlay „#ad #parteneriat”.", voiceover: "Antrenorul zice că încălzirea începe de acasă." },
    { sec: "3-9", action: "Își pune casca, deblochează trotineta, pornește pe pista de pe faleză.", voiceover: "Cască, o singură persoană pe trotinetă, pista de pe faleză." },
    { sec: "9-16", action: "Ajunge la stadion, parchează în zona marcată, începe alergarea.", voiceover: "Picioarele rămân odihnite pentru antrenament." },
    { sec: "16-22", action: "Final de antrenament, codul CAMPUS pe ecran.", voiceover: "Prima cursă e gratuită cu CAMPUS. Ne vedem pe pistă." },
  ], `Cu ce ajungi tu la antrenament? ${TROTIX_CTA_TAGS}`),
  concept(19, C.iasiFood, "Turul plăcintelor cu prima cursă gratuită", "Trei plăcintării, un singur traseu, zero mers pe jos între ele.", [
    { sec: "0-3", action: "Matei ține harta cu trei plăcintării marcate. Overlay „#ad #parteneriat”.", voiceover: "Trei plăcintării, un traseu, o seară." },
    { sec: "3-8", action: "Deblochează Trotix cu codul CAMPUS, își pune casca.", voiceover: "Prima cursă e gratuită cu codul CAMPUS." },
    { sec: "8-17", action: "Montaj: parchează în zona marcată la fiecare oprire, gustă, dă notă pe ecran.", voiceover: "Parcat în zona marcată, gustat, notat." },
    { sec: "17-23", action: "Clasamentul final cu trotineta parcată în fundal.", voiceover: "Câștigătoarea e… vă las să ghiciți în comentarii." },
  ], `Ce plăcintărie lipsește din tur? ${TROTIX_CTA_TAGS}`),
];

/* ================================================================== */
/* Video audits (Gemini pre-check)                                    */
/* ================================================================== */
/**
 * Both demo clips (public/demo-samples/voltz-{fail,pass}.mp4) are 10.0 s (240 frames @ 24 fps).
 * Every marker sits below DEMO_CLIP_DURATION_SEC − 1 so a click never seeks past the end;
 * the seed dry run re-reads the MP4 headers and checks both rules.
 * voltz-fail: no #ad overlay, VOLTZ Zero can 0–10 s, RedPeak can enters at ~7.5 s.
 * voltz-pass: „#ad · Parteneriat Plătit” overlay 0–10 s, VOLTZ Zero can 0–10 s, no end card.
 */
export const DEMO_CLIP_DURATION_SEC = 10;

export const MOCK_AUDIT_FAIL: VideoAuditReport = {
  overallStatus: "fail",
  anpcCompliant: false,
  competitorsDetected: ["RedPeak"],
  briefScore: 54,
  markers: [
    {
      timestampSec: 0,
      category: "anpc",
      severity: "fail",
      label: "Lipsește marcajul #ad / #parteneriat în primele secunde",
      fixSuggestion:
        "Adaugă pe ecran overlay-ul „#ad #parteneriat VOLTZ” de la 0 s până la cel puțin 3 s și începe descrierea cu #ad #parteneriat (ghidul ANPC pentru marketingul prin influenceri).",
    },
    {
      timestampSec: 2,
      category: "brief",
      severity: "pass",
      label: "Doza VOLTZ Zero cu logo-ul spre cameră de la 0 s la 7 s",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 5,
      category: "brief",
      severity: "warning",
      label: "Lipsește mesajul obligatoriu: „VOLTZ Zero — zero zahăr, energie full”",
      fixSuggestion: "Spune replica în voiceover (sau adaug-o ca text pe ecran) înainte de ~7 s.",
    },
    {
      timestampSec: 7,
      category: "competitor",
      severity: "fail",
      label: "Doză RedPeak vizibilă în cadru (de la ~7,5 s până la final)",
      fixSuggestion: "Refilmează de la 7 s fără doza RedPeak (sau decupează cadrul ori blurează doza) și păstrează doar doza VOLTZ Zero, cu logo-ul spre cameră.",
    },
    {
      timestampSec: 8.5,
      category: "brief",
      severity: "warning",
      label: "Lipsește mesajul de consum responsabil (18+, sarcină, sensibilitate la cafeină)",
      fixSuggestion:
        "Adaugă un end card de 2 s: „Nu este recomandat copiilor sub 18 ani, femeilor însărcinate sau persoanelor sensibile la cafeină.”",
    },
  ],
};

export const MOCK_AUDIT_PASS: VideoAuditReport = {
  overallStatus: "pass",
  anpcCompliant: true,
  competitorsDetected: [],
  briefScore: 92,
  markers: [
    {
      timestampSec: 0,
      category: "anpc",
      severity: "pass",
      label: "Overlay-ul „#ad · Parteneriat Plătit” e vizibil pe tot clipul (0–10 s)",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 2,
      category: "brief",
      severity: "pass",
      label: "VOLTZ Zero e menționat în primele 5 secunde",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 4,
      category: "competitor",
      severity: "pass",
      label: "Niciun brand concurent detectat în cadru sau în audio",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 6,
      category: "brief",
      severity: "pass",
      label: "Mesajul obligatoriu „zero zahăr, energie full” e rostit; logo-ul dozei rămâne pe ecran tot timpul",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 8.5,
      category: "brief",
      severity: "pass",
      label: "Mesajul de consum responsabil (18+) apare în descriere",
      fixSuggestion: "Opțional: arată-l și ca end card de 2 s, pentru cei care nu citesc descrierea.",
    },
  ],
};

/**
 * e…04 (@eliza.glowup): public/demo-samples/lumina-pass-eliza.mp4, 10.0 s.
 * On screen: „#parteneriat · Lumina Skin” label top 0–10 s, the Lumina Glow Serum bottle held to camera,
 * no competitor, no before/after shots.
 */
export const ELIZA_CLIP_DURATION_SEC = 10;

export const MOCK_AUDIT_LUMINA_PASS: VideoAuditReport = {
  overallStatus: "pass",
  anpcCompliant: true,
  competitorsDetected: [],
  briefScore: 90,
  markers: [
    {
      timestampSec: 0,
      category: "anpc",
      severity: "pass",
      label: "Eticheta „#parteneriat · Lumina Skin” e vizibilă pe tot clipul (0–10 s)",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 2,
      category: "brief",
      severity: "pass",
      label: "Lumina Glow Serum e ținut la cameră, cu eticheta lizibilă",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 5,
      category: "competitor",
      severity: "pass",
      label: "Niciun produs Glowé sau DermaPure în cadru sau în audio",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 7,
      category: "brief",
      severity: "pass",
      label: "Fără imagini înainte/după și fără afirmații medicale",
      fixSuggestion: "Opțional: spune „testat dermatologic” în voce, nu doar în descriere.",
    },
  ],
};

/**
 * e…03 (@alex.lifts.cluj): public/demo-samples/voltz-pass-alexandra.mp4, 10.03 s (mvhd 10 027 ms).
 * On screen: small „#parteneriat” label top-left 0–10 s, VOLTZ Zero can held to camera 3–4 s and drunk ~7 s,
 * no competitor, no end card → the responsible-consumption line is missing, so it waits for the agency.
 */
export const ALEXANDRA_CLIP_DURATION_SEC = 10.03;

export const MOCK_AUDIT_WARNING: VideoAuditReport = {
  overallStatus: "warning",
  anpcCompliant: true,
  competitorsDetected: [],
  briefScore: 78,
  markers: [
    {
      timestampSec: 0,
      category: "anpc",
      severity: "pass",
      label: "Marcajul „#parteneriat” e vizibil pe tot clipul (0–10 s)",
      fixSuggestion: "Opțional: mărește eticheta „#parteneriat” (e mică pe ecranul telefonului) și pune #ad #parteneriat și în descriere.",
    },
    {
      timestampSec: 3,
      category: "brief",
      severity: "pass",
      label: "Doza VOLTZ Zero cu logo-ul spre cameră (3–4 s)",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 5,
      category: "competitor",
      severity: "pass",
      label: "Niciun brand concurent detectat în cadru sau în audio",
      fixSuggestion: "Nicio modificare necesară.",
    },
    {
      timestampSec: 8.5,
      category: "brief",
      severity: "warning",
      label: "Lipsește mesajul de consum responsabil (18+, sarcină, sensibilitate la cafeină)",
      fixSuggestion:
        "Adaugă un end card de 2 s (sau un rând în descriere): „Nu este recomandat copiilor sub 18 ani, femeilor însărcinate sau persoanelor sensibile la cafeină.”",
    },
  ],
};

/* ================================================================== */
/* Campaigns (CampaignDetail = GET /api/campaigns/[id])                */
/* ================================================================== */
function campaignCreator(
  id: string,
  campaignId: string,
  creatorId: string,
  mixIds: readonly string[],
  concepts: TikTokConcept[],
  offerStatus: CampaignCreator["offerStatus"],
  brandStatus: NonNullable<CampaignCreator["brandStatus"]>,
): CampaignCreator {
  const creator = CREATOR_INDEX.get(creatorId) as CreatorProfile;
  return {
    id,
    campaignId,
    creatorId,
    allocatedFeeEur: creator.rateEur,
    uniqueReachEst: computeCreatorUniqueReach(creatorId, mixIds),
    concepts: concepts.filter((c) => c.creatorId === creatorId),
    offerStatus,
    brandStatus,
    creator,
  };
}

const VOLTZ_DELIVERABLES: DeliverableItem[] = [
  {
    id: "e0000000-0000-4000-8000-000000000001",
    campaignId: MOCK_CAMPAIGN_IDS.voltz,
    creatorId: C.raduRespawn,
    videoUrl: "/demo-samples/voltz-fail.mp4",
    durationSec: DEMO_CLIP_DURATION_SEC,
    status: "agency_rejected",
    audit: MOCK_AUDIT_FAIL,
    createdAt: "2026-12-12T09:42:00.000Z",
  },
  {
    id: "e0000000-0000-4000-8000-000000000002",
    campaignId: MOCK_CAMPAIGN_IDS.voltz,
    creatorId: C.raduRespawn,
    videoUrl: "/demo-samples/voltz-pass.mp4",
    durationSec: DEMO_CLIP_DURATION_SEC,
    status: "brand_approved",
    audit: MOCK_AUDIT_PASS,
    brandFeedback: "Acum #ad se vede de la prima secundă și doza rămâne în cadru — aprobat ca atare. Te rugăm să-l postezi marți la 19:00.",
    createdAt: "2026-12-12T10:20:00.000Z",
  },
  {
    id: "e0000000-0000-4000-8000-000000000003",
    campaignId: MOCK_CAMPAIGN_IDS.voltz,
    creatorId: C.alexLifts,
    videoUrl: "/demo-samples/voltz-pass-alexandra.mp4",
    durationSec: ALEXANDRA_CLIP_DURATION_SEC,
    status: "ai_checked",
    audit: MOCK_AUDIT_WARNING,
    createdAt: "2026-12-12T10:05:00.000Z",
  },
];

/** Eliza's Lumina clip: approved by the agency, waiting for the brand in the Delivery Room. */
const LUMINA_DELIVERABLES: DeliverableItem[] = [
  {
    id: "e0000000-0000-4000-8000-000000000004",
    campaignId: MOCK_CAMPAIGN_IDS.lumina,
    creatorId: C.elizaGlowup,
    videoUrl: "/demo-samples/lumina-pass-eliza.mp4",
    durationSec: ELIZA_CLIP_DURATION_SEC,
    status: "agency_approved",
    audit: MOCK_AUDIT_LUMINA_PASS,
    createdAt: "2026-12-12T11:40:00.000Z",
  },
];

export const MOCK_CAMPAIGNS: CampaignDetail[] = [
  {
    id: MOCK_CAMPAIGN_IDS.voltz,
    agencyId: AGENCY_IDS.wave,
    brandName: "VOLTZ Energy",
    brandUrl: MOCK_BRIEF_VOLTZ.brandUrl ?? null,
    budgetEur: 15_000,
    status: "sent_to_creators",
    brief: MOCK_BRIEF_VOLTZ,
    risk: MOCK_RISK_VOLTZ,
    matchSummary: MOCK_GRAPH_VOLTZ,
    pitchSlug: "voltz-genz-energy",
    createdAt: "2026-12-12T07:30:00.000Z",
    creators: [
      campaignCreator("f0000000-0000-4000-8000-000000000001", MOCK_CAMPAIGN_IDS.voltz, C.maraBeats, VOLTZ_OPTIMIZED_IDS, MOCK_CONCEPTS_VOLTZ, "sent", "approved"),
      campaignCreator("f0000000-0000-4000-8000-000000000002", MOCK_CAMPAIGN_IDS.voltz, C.raduRespawn, VOLTZ_OPTIMIZED_IDS, MOCK_CONCEPTS_VOLTZ, "accepted", "approved"),
      campaignCreator("f0000000-0000-4000-8000-000000000003", MOCK_CAMPAIGN_IDS.voltz, C.alexLifts, VOLTZ_OPTIMIZED_IDS, MOCK_CONCEPTS_VOLTZ, "accepted", "approved"),
      campaignCreator("f0000000-0000-4000-8000-000000000004", MOCK_CAMPAIGN_IDS.voltz, C.miciCovrigi, VOLTZ_OPTIMIZED_IDS, MOCK_CONCEPTS_VOLTZ, "sent", "approved"),
    ],
    deliverables: VOLTZ_DELIVERABLES,
  },
  {
    id: MOCK_CAMPAIGN_IDS.lumina,
    agencyId: AGENCY_IDS.wave,
    brandName: "Lumina Skin",
    brandUrl: MOCK_BRIEF_LUMINA.brandUrl ?? null,
    budgetEur: 9_000,
    status: "sent_to_creators",
    brief: MOCK_BRIEF_LUMINA,
    risk: MOCK_RISK_LUMINA,
    matchSummary: MOCK_GRAPH_LUMINA,
    pitchSlug: "lumina-skin-glow",
    createdAt: "2026-12-12T08:55:00.000Z",
    creators: [
      campaignCreator("f0000000-0000-4000-8000-000000000005", MOCK_CAMPAIGN_IDS.lumina, C.elizaGlowup, LUMINA_OPTIMIZED_IDS, MOCK_CONCEPTS_LUMINA, "accepted", "approved"),
      campaignCreator("f0000000-0000-4000-8000-000000000006", MOCK_CAMPAIGN_IDS.lumina, C.alexLifts, LUMINA_OPTIMIZED_IDS, MOCK_CONCEPTS_LUMINA, "sent", "approved"),
      campaignCreator("f0000000-0000-4000-8000-000000000007", MOCK_CAMPAIGN_IDS.lumina, C.ioanaZice, LUMINA_OPTIMIZED_IDS, MOCK_CONCEPTS_LUMINA, "sent", "approved"),
    ],
    deliverables: LUMINA_DELIVERABLES,
  },
  {
    id: MOCK_CAMPAIGN_IDS.trotix,
    agencyId: AGENCY_IDS.nova,
    brandName: "Trotix",
    brandUrl: MOCK_BRIEF_TROTIX.brandUrl ?? null,
    budgetEur: 10_000,
    status: "sent_to_brand",
    brief: MOCK_BRIEF_TROTIX,
    risk: MOCK_RISK_TROTIX,
    matchSummary: MOCK_GRAPH_TROTIX,
    pitchSlug: "trotix-campus-ride",
    createdAt: "2026-12-12T09:20:00.000Z",
    creators: [
      campaignCreator("f0000000-0000-4000-8000-000000000008", MOCK_CAMPAIGN_IDS.trotix, C.nadiaVocals, TROTIX_OPTIMIZED_IDS, MOCK_CONCEPTS_TROTIX, "pending", "pending"),
      campaignCreator("f0000000-0000-4000-8000-000000000009", MOCK_CAMPAIGN_IDS.trotix, C.biancaBytes, TROTIX_OPTIMIZED_IDS, MOCK_CONCEPTS_TROTIX, "pending", "pending"),
      campaignCreator("f0000000-0000-4000-8000-000000000010", MOCK_CAMPAIGN_IDS.trotix, C.sorinSprint, TROTIX_OPTIMIZED_IDS, MOCK_CONCEPTS_TROTIX, "pending", "pending"),
      campaignCreator("f0000000-0000-4000-8000-000000000011", MOCK_CAMPAIGN_IDS.trotix, C.iasiFood, TROTIX_OPTIMIZED_IDS, MOCK_CONCEPTS_TROTIX, "pending", "pending"),
    ],
    deliverables: [],
  },
];

/* ================================================================== */
/* Getters                                                            */
/* ================================================================== */
export const getAgency = (idOrSlug: string) => MOCK_AGENCIES.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
export const getCreator = (id: string) => CREATOR_INDEX.get(id);
export const getCreatorsByAgency = (agencyId: string) => MOCK_CREATORS.filter((c) => c.agencyId === agencyId);
export const getCampaign = (id: string) => MOCK_CAMPAIGNS.find((c) => c.id === id);
export const getCampaignBySlug = (slug: string) => MOCK_CAMPAIGNS.find((c) => c.pitchSlug === slug);
export const getCampaignsByAgency = (agencyId: string) => MOCK_CAMPAIGNS.filter((c) => c.agencyId === agencyId);
export const getDeliverablesForCreator = (creatorId: string, campaignId?: string): DeliverableItem[] =>
  MOCK_CAMPAIGNS.filter((c) => !campaignId || c.id === campaignId).flatMap((c) =>
    c.deliverables.filter((d) => d.creatorId === creatorId),
  );

/* ================================================================== */
/* Self-check                                                         */
/* ================================================================== */
function check(label: string, schema: z.ZodType, value: unknown): void {
  const res = schema.safeParse(value);
  if (!res.success) throw new Error(`mock-data: ${label} failed schema validation:\n${res.error.message}`);
}

function invariant(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(`mock-data: ${message}`);
}

/** Zod-parses every export against src/types/schema.ts and checks cross-references. Throws on failure. */
export function assertMockData(): void {
  check("MOCK_AGENCIES", z.array(AgencyTenantSchema), MOCK_AGENCIES);
  check("MOCK_CREATORS", z.array(CreatorProfileSchema), MOCK_CREATORS);
  check("MOCK_OVERLAPS", z.array(GraphEdgeSchema), MOCK_OVERLAPS);
  check("MOCK_BRIEF_VOLTZ", BriefExtractedSchema, MOCK_BRIEF_VOLTZ);
  check("MOCK_BRIEF_LUMINA", BriefExtractedSchema, MOCK_BRIEF_LUMINA);
  check("MOCK_BRIEF_TROTIX", BriefExtractedSchema, MOCK_BRIEF_TROTIX);
  check("MOCK_RISK_VOLTZ", BrandRiskReportSchema, MOCK_RISK_VOLTZ);
  check("MOCK_RISK_LUMINA", BrandRiskReportSchema, MOCK_RISK_LUMINA);
  check("MOCK_RISK_TROTIX", BrandRiskReportSchema, MOCK_RISK_TROTIX);
  check("MOCK_GRAPH_VOLTZ", OverlapGraphDataSchema, MOCK_GRAPH_VOLTZ);
  check("MOCK_GRAPH_LUMINA", OverlapGraphDataSchema, MOCK_GRAPH_LUMINA);
  check("MOCK_GRAPH_TROTIX", OverlapGraphDataSchema, MOCK_GRAPH_TROTIX);
  check("MOCK_CONCEPTS_VOLTZ", z.array(TikTokConceptSchema), MOCK_CONCEPTS_VOLTZ);
  check("MOCK_CONCEPTS_LUMINA", z.array(TikTokConceptSchema), MOCK_CONCEPTS_LUMINA);
  check("MOCK_CONCEPTS_TROTIX", z.array(TikTokConceptSchema), MOCK_CONCEPTS_TROTIX);
  check("MOCK_AUDIT_FAIL", VideoAuditReportSchema, MOCK_AUDIT_FAIL);
  check("MOCK_AUDIT_PASS", VideoAuditReportSchema, MOCK_AUDIT_PASS);
  check("MOCK_AUDIT_WARNING", VideoAuditReportSchema, MOCK_AUDIT_WARNING);
  check("MOCK_AUDIT_LUMINA_PASS", VideoAuditReportSchema, MOCK_AUDIT_LUMINA_PASS);
  check("MOCK_CAMPAIGNS", z.array(CampaignDetailSchema), MOCK_CAMPAIGNS);

  invariant(new Set(MOCK_CREATORS.map((c) => c.id)).size === MOCK_CREATORS.length, "duplicate creator ids");
  invariant(new Set(MOCK_OVERLAPS.map((e) => e.id)).size === MOCK_OVERLAPS.length, "duplicate overlap edges");
  for (const c of MOCK_CREATORS) invariant(getAgency(c.agencyId), `creator ${c.handle} has unknown agency`);
  for (const e of MOCK_OVERLAPS) {
    const a = CREATOR_INDEX.get(e.source);
    const b = CREATOR_INDEX.get(e.target);
    invariant(a && b, `edge ${e.id} references an unknown creator`);
    invariant(a.agencyId === b.agencyId, `edge ${e.id} crosses agencies`);
    invariant(e.source < e.target && e.id === `${e.source}-${e.target}`, `edge ${e.id} is not ordered source < target`);
  }
  for (const k of [...MOCK_CONCEPTS_VOLTZ, ...MOCK_CONCEPTS_LUMINA, ...MOCK_CONCEPTS_TROTIX]) {
    invariant(CREATOR_INDEX.has(k.creatorId), `concept ${k.id} references an unknown creator`);
    invariant(k.cta.includes("#ad #parteneriat"), `concept ${k.id} CTA lacks #ad #parteneriat`);
  }
  for (const camp of MOCK_CAMPAIGNS) {
    invariant(camp.matchSummary === null || camp.matchSummary.naiveMix.totalCostEur <= camp.budgetEur, `${camp.brandName} naive mix over budget`);
    invariant(camp.matchSummary === null || camp.matchSummary.optimizedMix.totalCostEur <= camp.budgetEur, `${camp.brandName} optimized mix over budget`);
    for (const cc of camp.creators) {
      const creator = CREATOR_INDEX.get(cc.creatorId);
      invariant(creator && creator.agencyId === camp.agencyId, `${camp.brandName}: creator ${cc.creatorId} not in campaign agency`);
      invariant(cc.offerStatus === "pending" || cc.brandStatus === "approved", `${camp.brandName}: offer to ${creator?.handle} sent without the brand's approval`);
    }
    for (const d of camp.deliverables) {
      invariant(d.campaignId === camp.id, `deliverable ${d.id} has wrong campaignId`);
      invariant(
        camp.creators.some((cc) => cc.creatorId === d.creatorId && cc.offerStatus === "accepted"),
        `deliverable ${d.id}: its creator has not accepted the offer`,
      );
    }
  }
  invariant(getDeliverablesForCreator(DEMO_CREATOR_ID, DEMO_CAMPAIGN_ID).length > 0, "DEMO_CREATOR_ID has no deliverable");
  invariant(MOCK_GRAPH_TROTIX.savingsPct >= 0.2, `Trotix unique-reach gain ${MOCK_GRAPH_TROTIX.savingsPct} < +20%`);
}
