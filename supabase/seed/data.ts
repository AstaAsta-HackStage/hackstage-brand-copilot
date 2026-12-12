/**
 * Seed data (owner: P1) — pure data, no I/O. Validated by `npm run db:seed:dry`.
 *
 *  - 2 agencies (fixed ids)
 *  - 40 FICTIONAL creators (GDPR Art. 9.5): c…01–12 ARE mock-data's MOCK_CREATORS (UI mock === DB),
 *    c…13–40 are defined below (grouped by niche in NICHES order). 26 Wave / 14 Nova, 6–7 per niche.
 *  - overlap matrix: every same-agency pair once (a < b). Pairs among c…01–12 keep the
 *    MOCK_OVERLAPS value; all others are drawn from the niche-pair ranges in ./overlaps.ts
 *    with a seeded PRNG (deterministic).
 *  - 2 demo campaigns (+ campaign_creators + deliverables) taken 1:1 from MOCK_CAMPAIGNS.
 *
 * Unique reach model (shared with P3): uniqueReach = Σ followers − Σ_pairs overlap × min(f_a, f_b)
 *
 * Tuning rules for the 17 extra Wave creators (enforced by ./invariants.ts):
 *  - music / comedy extras have fewer followers than c…01–04, so the naive pick
 *    (top-4 music + comedy by followers) stays exactly VOLTZ_NAIVE_IDS;
 *  - every extra is smaller AND pricier per follower / per view than the mock creators of its
 *    niche, so no reach-maximising optimizer ever prefers an extra over a mock creator.
 */
import type {
  AgencyTenant,
  Campaign,
  CampaignCreator,
  CreatorProfile,
  DeliverableItem,
  Niche,
} from "@/types/schema";
import {
  LUMINA_NAIVE_IDS,
  LUMINA_OPTIMIZED_IDS,
  MOCK_AGENCIES,
  MOCK_CAMPAIGNS,
  MOCK_CREATORS,
  MOCK_OVERLAPS,
  VOLTZ_NAIVE_IDS,
  VOLTZ_OPTIMIZED_IDS,
} from "@/lib/mock-data";
import { generateOverlaps, type GeneratedOverlap } from "./overlaps";
import { pairKey, type SeedOverlap } from "./reach";

export const AGENCY_IDS = {
  wave: "11111111-1111-4111-8111-111111111111",
  nova: "22222222-2222-4222-8222-222222222222",
} as const;

export const DEMO_CAMPAIGN_IDS = {
  voltz: "d0000000-0000-4000-8000-000000000001", // Gen-Z energy drink, 15.000 €
  lumina: "d0000000-0000-4000-8000-000000000002", // Lumina Skin, beauty, 9.000 €
} as const;

/** c0000000-0000-4000-8000-0000000000NN (NN = 1..40, decimal, zero-padded to 12 digits). */
export const creatorId = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/* ================================================================== */
/* Agencies                                                           */
/* ================================================================== */
export const SEED_AGENCIES: AgencyTenant[] = MOCK_AGENCIES;

/* ================================================================== */
/* Creators 13–40 (fictional personas; no real people, brands, festivals or games) */
/* ================================================================== */
type ExtraCreator = Omit<CreatorProfile, "id" | "agencyId" | "niche" | "avatarUrl" | "bioSummary"> & {
  bioSummary: string;
};

function extra(n: number, agency: keyof typeof AGENCY_IDS, niche: Niche, c: ExtraCreator): CreatorProfile {
  return { id: creatorId(n), agencyId: AGENCY_IDS[agency], niche, ...c, avatarUrl: null };
}

export const EXTRA_CREATORS: CreatorProfile[] = [
  // ---- music (trap / festival) ----
  extra(13, "wave", "music", {
    handle: "@rares.subbass",
    fullName: "Rareș Dobre",
    tone: "hard-hitting, hype, studio banter, RO trap slang",
    followers: 243_800,
    avgViews: 61_900,
    engagementRate: 0.066,
    rateEur: 2_300,
    audienceClusters: ["romanian_trap_fans", "bedroom_producers", "cluj_students"],
    brandSafetyScore: 79,
    bioSummary:
      "Cluj trap producer breaking down how he builds sub-bass drops and flips viewer voice notes into hooks. Speaks to student rap fans who want to start producing on a laptop.",
  }),
  extra(14, "wave", "music", {
    handle: "@sabina.afterhours",
    fullName: "Sabina Lungu",
    tone: "energetic, glossy, crowd-hyping festival diary",
    followers: 176_500,
    avgViews: 44_800,
    engagementRate: 0.071,
    rateEur: 1_750,
    audienceClusters: ["festival_goers", "nightlife_18_24", "house_techno_fans"],
    brandSafetyScore: 85,
    bioSummary:
      "House DJ filming booth-cam transitions and festival-season diaries from the Black Sea coast to Bucharest clubs. Followed by 18–24 party-goers hunting for the next weekend line-up.",
  }),
  extra(15, "nova", "music", {
    handle: "@nadia.vocals",
    fullName: "Nadia Crăciun",
    tone: "soulful, polished, heartfelt big-sister warmth",
    followers: 486_200,
    avgViews: 126_400,
    engagementRate: 0.063,
    rateEur: 3_900,
    audienceClusters: ["pop_rnb_listeners", "bucharest_genz_music", "singing_hobbyists", "festival_goers"],
    brandSafetyScore: 93,
    bioSummary:
      "Pop and R&B vocalist posting one-take covers, harmony stacks and songwriting diaries from her home studio. Her audience is mostly young women who sing along and send in song requests.",
  }),
  extra(16, "nova", "music", {
    handle: "@edi.drillro",
    fullName: "Eduard Manole",
    tone: "raw, confrontational, street-smart punchlines",
    followers: 342_700,
    avgViews: 82_300,
    engagementRate: 0.057,
    rateEur: 2_900,
    audienceClusters: ["romanian_trap_fans", "drill_rap_fans", "constanta_18_24", "nightlife_18_24"],
    brandSafetyScore: 68,
    bioSummary:
      "Drill rapper from Constanța known for Friday freestyles over viewer-picked beats and behind-the-scenes clips from video shoots. Edgy lyrics and a loyal 18–24 rap audience.",
  }),
  extra(17, "nova", "music", {
    handle: "@toma.vinyl",
    fullName: "Toma Gheorghiu",
    tone: "laid-back, crate-digger geek, dry humour",
    followers: 208_300,
    avgViews: 49_900,
    engagementRate: 0.069,
    rateEur: 1_950,
    audienceClusters: ["vinyl_collectors", "house_techno_fans", "timisoara_students"],
    brandSafetyScore: 86,
    bioSummary:
      "Timișoara selector digging through flea-market vinyl and mixing forgotten Romanian disco into modern electronic sets. Attracts music nerds, students and after-hours club regulars.",
  }),

  // ---- comedy (vlogs / sketches) ----
  extra(18, "wave", "comedy", {
    handle: "@petru.pe.scurt",
    fullName: "Petru Avram",
    tone: "dry, fast-paced, self-deprecating office humour",
    followers: 214_300,
    avgViews: 61_300,
    engagementRate: 0.079,
    rateEur: 2_150,
    audienceClusters: ["office_humor_millennials", "bucharest_genz_memes", "young_professionals_bucharest"],
    brandSafetyScore: 87,
    bioSummary:
      "Thirty-second sketches about open-space offices, pointless meetings and Monday mornings in Bucharest. Relatable for young professionals in their first corporate job.",
  }),
  extra(19, "wave", "comedy", {
    handle: "@anca.face.fete",
    fullName: "Anca Dumitrache",
    tone: "expressive, family-friendly, impression-driven",
    followers: 187_400,
    avgViews: 55_600,
    engagementRate: 0.088,
    rateEur: 1_950,
    audienceClusters: ["family_humor_ro", "students_bucharest", "sketch_comedy_fans"],
    brandSafetyScore: 90,
    bioSummary:
      "Character comedian doing impressions of Romanian mums, teachers and nosy neighbours. Clean, family-friendly humour shared in student and family group chats alike.",
  }),
  extra(20, "wave", "comedy", {
    handle: "@luca.vlogheaza",
    fullName: "Luca Pavel",
    tone: "chaotic, prank-loving, loud flatmate energy",
    followers: 134_900,
    avgViews: 37_200,
    engagementRate: 0.094,
    rateEur: 1_450,
    audienceClusters: ["timisoara_students", "prank_vlog_fans", "bucharest_genz_memes"],
    brandSafetyScore: 76,
    bioSummary:
      "Daily vlogs and harmless pranks from a shared student flat in Timișoara. Fast cuts, inside jokes and a Gen-Z audience that votes on the next dare.",
  }),
  extra(21, "nova", "comedy", {
    handle: "@bunica.online",
    fullName: "Simona Lazăr",
    tone: "wholesome, nostalgic, deadpan grandma character",
    followers: 264_100,
    avgViews: 81_900,
    engagementRate: 0.096,
    rateEur: 2_400,
    audienceClusters: ["family_humor_ro", "millennial_nostalgia", "sketch_comedy_fans"],
    brandSafetyScore: 95,
    bioSummary:
      "Plays a village grandmother discovering smartphones, online shopping and video calls. Wholesome character comedy loved by millennials and their parents.",
  }),
  extra(22, "nova", "comedy", {
    handle: "@corporatistul.trist",
    fullName: "Șerban Coman",
    tone: "sarcastic, melancholic, spreadsheet jokes",
    followers: 172_800,
    avgViews: 48_400,
    engagementRate: 0.081,
    rateEur: 1_700,
    audienceClusters: ["office_humor_millennials", "young_professionals_bucharest", "standup_fans"],
    brandSafetyScore: 89,
    bioSummary:
      "Deadpan monologues from the life of a tired corporate employee: deadlines, team buildings and coffee-machine politics. Core audience is 25–34 office workers in big cities.",
  }),

  // ---- gaming_tech ----
  extra(23, "wave", "gaming_tech", {
    handle: "@denis.joaca",
    fullName: "Denis Florea",
    tone: "loud, meme-heavy, rage-and-laugh commentary",
    followers: 214_700,
    avgViews: 55_300,
    engagementRate: 0.061,
    rateEur: 2_550,
    audienceClusters: ["console_gamers", "mobile_gamers", "esports_fans"],
    brandSafetyScore: 83,
    bioSummary:
      "Console and mobile gaming clips with funny fails, ranked rage moments and weekly viewer tournaments. Watched by competitive young gamers who play after classes.",
  }),
  extra(24, "wave", "gaming_tech", {
    handle: "@ana.unboxing",
    fullName: "Ana Costache",
    tone: "clear, practical, friendly tech explainer",
    followers: 163_200,
    avgViews: 41_700,
    engagementRate: 0.058,
    rateEur: 2_000,
    audienceClusters: ["budget_tech_shoppers", "tech_curious_women", "students_bucharest"],
    brandSafetyScore: 94,
    bioSummary:
      "Unboxes and stress-tests budget phones, earbuds and laptops for students. Honest pros and cons in under a minute, for people buying tech on a tight budget.",
  }),
  extra(25, "wave", "gaming_tech", {
    handle: "@horia.buildeaza",
    fullName: "Horia Stanciu",
    tone: "methodical, nerdy, calm benchmark talk",
    followers: 118_600,
    avgViews: 29_400,
    engagementRate: 0.067,
    rateEur: 1_500,
    audienceClusters: ["pc_builders", "pc_gamers_ro", "hardware_enthusiasts"],
    brandSafetyScore: 91,
    bioSummary:
      "Builds and mods gaming PCs on camera, from budget rigs to water-cooled showpieces, with benchmark comparisons. Speaks to hardware enthusiasts planning their next upgrade.",
  }),
  extra(26, "nova", "gaming_tech", {
    handle: "@vali.speedrun",
    fullName: "Valentin Ilie",
    tone: "focused, nostalgic, record-chasing hype",
    followers: 236_500,
    avgViews: 63_900,
    engagementRate: 0.062,
    rateEur: 2_500,
    audienceClusters: ["retro_gamers", "stream_viewers_night", "pc_gamers_ro"],
    brandSafetyScore: 85,
    bioSummary:
      "Speedruns retro platformers and explains the glitches behind each record attempt, plus late-night stream highlights. A community of nostalgic gamers and night-owl stream viewers.",
  }),
  extra(27, "nova", "gaming_tech", {
    handle: "@oana.gadgeturi",
    fullName: "Oana Preda",
    tone: "patient, jargon-free, everyday-tech helper",
    followers: 127_400,
    avgViews: 34_400,
    engagementRate: 0.071,
    rateEur: 1_450,
    audienceClusters: ["smart_home_beginners", "tech_curious_women", "budget_tech_shoppers"],
    brandSafetyScore: 95,
    bioSummary:
      "Explains smart-home gadgets, apps and phone tricks for people who are not into tech. Step-by-step, jargon-free tips for young families and first-time gadget buyers.",
  }),

  // ---- fitness_sports ----
  extra(28, "wave", "fitness_sports", {
    handle: "@carla.streetworkout",
    fullName: "Carla Tudose",
    tone: "tough-love, upbeat, challenge-driven",
    followers: 178_600,
    avgViews: 50_200,
    engagementRate: 0.078,
    rateEur: 2_300,
    audienceClusters: ["calisthenics_bucharest", "street_workout_fans", "gym_beginners"],
    brandSafetyScore: 92,
    bioSummary:
      "Calisthenics athlete training in Bucharest's outdoor workout parks: pull-up progressions, handstand drills and 30-day challenges. Motivates beginners who want to get strong without a gym membership.",
  }),
  extra(29, "wave", "fitness_sports", {
    handle: "@mihnea.pe.munte",
    fullName: "Mihnea Oprea",
    tone: "calm, adventurous, nature-loving storyteller",
    followers: 142_900,
    avgViews: 39_600,
    engagementRate: 0.083,
    rateEur: 1_900,
    audienceClusters: ["trail_runners", "hikers_carpathians", "running_community"],
    brandSafetyScore: 96,
    bioSummary:
      "Trail runner and mountain guide from Brașov sharing ridge runs, gear checks and sunrise hikes in the Carpathians. Followed by outdoor lovers planning their weekend escapes.",
  }),
  extra(30, "wave", "fitness_sports", {
    handle: "@irina.mobility",
    fullName: "Irina Sandu",
    tone: "gentle, reassuring, physio-informed",
    followers: 97_800,
    avgViews: 26_900,
    engagementRate: 0.089,
    rateEur: 1_350,
    audienceClusters: ["office_workers_wellness", "yoga_pilates_home", "healthy_eating_ro"],
    brandSafetyScore: 97,
    bioSummary:
      "Ten-minute mobility, yoga and pilates routines for people who sit at a desk all day. Calm, physio-informed guidance for office workers with stiff backs.",
  }),
  extra(31, "nova", "fitness_sports", {
    handle: "@fotbal.cu.cezar",
    fullName: "Cezar Voicu",
    tone: "banter-heavy, competitive, coach on the pitch",
    followers: 218_900,
    avgViews: 66_800,
    engagementRate: 0.079,
    rateEur: 2_350,
    audienceClusters: ["amateur_football", "five_a_side_players", "football_fans_ro"],
    brandSafetyScore: 87,
    bioSummary:
      "Amateur football coach posting skill drills, five-a-side match highlights and crossbar challenges with his Sunday-league team. Big following among young men who play football with friends.",
  }),

  // ---- beauty_lifestyle ----
  extra(32, "wave", "beauty_lifestyle", {
    handle: "@teodora.thrift",
    fullName: "Teodora Nistor",
    tone: "bubbly, thrifty, style big-sister",
    followers: 221_500,
    avgViews: 60_800,
    engagementRate: 0.082,
    rateEur: 2_150,
    audienceClusters: ["thrift_fashion_hunters", "grwm_viewers", "cluj_students"],
    brandSafetyScore: 90,
    bioSummary:
      "Thrift hauls, outfit challenges under 100 lei and get-ready-with-me videos from Cluj. Inspires students to build a wardrobe from second-hand finds.",
  }),
  extra(33, "wave", "beauty_lifestyle", {
    handle: "@patri.makeup",
    fullName: "Patricia Ursu",
    tone: "bold, glam, confident tutorial voice",
    followers: 168_900,
    avgViews: 47_500,
    engagementRate: 0.085,
    rateEur: 1_700,
    audienceClusters: ["makeup_enthusiasts", "festival_looks", "beauty_genz_women"],
    brandSafetyScore: 88,
    bioSummary:
      "Makeup artist creating bold transformations, festival glitter looks and quick fixes for everyday mistakes. Her Gen-Z audience recreates the looks and tags her in the results.",
  }),
  extra(34, "wave", "beauty_lifestyle", {
    handle: "@sara.slowliving",
    fullName: "Sara Dinu",
    tone: "serene, cosy, mindful",
    followers: 104_300,
    avgViews: 30_200,
    engagementRate: 0.092,
    rateEur: 1_150,
    audienceClusters: ["slow_living_home", "self_care_routines", "bucharest_lifestyle"],
    brandSafetyScore: 96,
    bioSummary:
      "Slow mornings, tidy-home resets and simple self-care rituals filmed in a small-city apartment. A calm corner for young women looking to unwind after work.",
  }),
  extra(35, "nova", "beauty_lifestyle", {
    handle: "@iris.unghii",
    fullName: "Iris Bejan",
    tone: "playful, crafty, satisfying close-ups",
    followers: 203_700,
    avgViews: 58_100,
    engagementRate: 0.084,
    rateEur: 1_900,
    audienceClusters: ["nail_art_fans", "budget_glam", "beauty_genz_women"],
    brandSafetyScore: 91,
    bioSummary:
      "Self-taught nail artist from Iași posting satisfying nail-art close-ups and salon-at-home tutorials on a budget. Viewers are mostly young women who do their own manicure.",
  }),
  extra(36, "nova", "beauty_lifestyle", {
    handle: "@tibi.grooming",
    fullName: "Tiberiu Albu",
    tone: "straight-talking, barbershop banter",
    followers: 121_600,
    avgViews: 33_800,
    engagementRate: 0.076,
    rateEur: 1_250,
    audienceClusters: ["mens_grooming", "barbershop_culture", "skincare_beginners"],
    brandSafetyScore: 93,
    bioSummary:
      "Barber from Oradea sharing fade tutorials, beard care and no-nonsense skincare basics for men. Speaks to guys building their first grooming routine.",
  }),

  // ---- food_street (the bridge niche) ----
  extra(37, "wave", "food_street", {
    handle: "@gratar.la.bloc",
    fullName: "Bogdan Enache",
    tone: "jovial, smoky, weekend-dad jokes",
    followers: 208_400,
    avgViews: 67_000,
    engagementRate: 0.087,
    rateEur: 2_050,
    audienceClusters: ["bbq_grill_fans", "street_food_lovers", "weekend_market_goers"],
    brandSafetyScore: 84,
    bioSummary:
      "Balcony grill master recreating street-food classics at home: burgers, mici and flatbreads over charcoal. Weekend cooking fun for meat lovers and market-goers.",
  }),
  extra(38, "wave", "food_street", {
    handle: "@clujeanca.flamanda",
    fullName: "Larisa Pop",
    tone: "curious, upbeat, honest ratings",
    followers: 171_300,
    avgViews: 54_000,
    engagementRate: 0.09,
    rateEur: 1_750,
    audienceClusters: ["cluj_foodies", "brunch_cafe_hoppers", "budget_students"],
    brandSafetyScore: 93,
    bioSummary:
      "Eats her way through Cluj food markets, brunch spots and student canteens, rating each bite out of ten. Trusted by students and young professionals choosing where to eat this weekend.",
  }),
  extra(39, "wave", "food_street", {
    handle: "@noaptea.shaorma",
    fullName: "Robert Iacob",
    tone: "sleepy-funny, unfiltered after-party cravings",
    followers: 126_800,
    avgViews: 38_900,
    engagementRate: 0.097,
    rateEur: 1_400,
    audienceClusters: ["late_night_eats", "nightlife_18_24", "timisoara_students"],
    brandSafetyScore: 78,
    bioSummary:
      "Reviews late-night shaorma, pizza slices and kebab stands after a night out in Timișoara. Honest, half-asleep verdicts for students with after-party cravings.",
  }),
  extra(40, "nova", "food_street", {
    handle: "@piata.cu.gust",
    fullName: "Camelia Roșu",
    tone: "warm, traditional, storytelling cook",
    followers: 157_300,
    avgViews: 50_600,
    engagementRate: 0.091,
    rateEur: 1_650,
    audienceClusters: ["farmers_market_shoppers", "traditional_recipes_fans", "street_food_lovers"],
    brandSafetyScore: 97,
    bioSummary:
      "Shops at Sibiu farmers' markets and turns seasonal produce into modern takes on traditional street snacks. Loved by home cooks who care about local ingredients.",
  }),
];

/** 40 creators: c…01–12 = MOCK_CREATORS (identical objects), c…13–40 = EXTRA_CREATORS. */
export const SEED_CREATORS: CreatorProfile[] = [...MOCK_CREATORS, ...EXTRA_CREATORS];

/* ================================================================== */
/* Overlap matrix                                                     */
/* ================================================================== */
/** MOCK_OVERLAPS as pairKey → overlapPct: authoritative for every pair among c…01–12. */
export const MOCK_OVERLAP_OVERRIDES: ReadonlyMap<string, number> = new Map(
  MOCK_OVERLAPS.map((e) => [pairKey(e.source, e.target), e.overlapPct]),
);

/** Same rows as SEED_OVERLAPS plus `source` ("mock" | "prng") and `nichePair` for the dry-run report. */
export const SEED_OVERLAPS_DETAILED: GeneratedOverlap[] = generateOverlaps(SEED_CREATORS, MOCK_OVERLAP_OVERRIDES);

export const SEED_OVERLAPS: SeedOverlap[] = SEED_OVERLAPS_DETAILED.map(({ agencyId, a, b, overlapPct }) => ({
  agencyId,
  a,
  b,
  overlapPct,
}));

/* ================================================================== */
/* Demo campaigns (+ children) — 1:1 from MOCK_CAMPAIGNS               */
/* ================================================================== */
export const SEED_CAMPAIGNS: Campaign[] = MOCK_CAMPAIGNS.map((c) => ({
  id: c.id,
  agencyId: c.agencyId,
  brandName: c.brandName,
  brandUrl: c.brandUrl,
  budgetEur: c.budgetEur,
  status: c.status,
  brief: c.brief,
  risk: c.risk,
  matchSummary: c.matchSummary,
  pitchSlug: c.pitchSlug,
  createdAt: c.createdAt,
}));

/** campaign_creators rows f0000000-…; the joined `creator` is UI-only and not stored. */
export const SEED_CAMPAIGN_CREATORS: Omit<CampaignCreator, "creator">[] = MOCK_CAMPAIGNS.flatMap((c) =>
  c.creators.map((cc) => ({
    id: cc.id,
    campaignId: cc.campaignId,
    creatorId: cc.creatorId,
    allocatedFeeEur: cc.allocatedFeeEur,
    uniqueReachEst: cc.uniqueReachEst,
    concepts: cc.concepts,
    offerStatus: cc.offerStatus,
  })),
);

/** deliverables rows e0000000-… (VOLTZ: one failing audit, one approved, one fresh upload). */
export const SEED_DELIVERABLES: DeliverableItem[] = MOCK_CAMPAIGNS.flatMap((c) => c.deliverables);

/* ================================================================== */
/* Demo mixes (P3 Cached Safe Fallback uses the same ids)              */
/* ================================================================== */
export const DEMO_MIXES = {
  voltz: { naive: [...VOLTZ_NAIVE_IDS] as string[], optimized: [...VOLTZ_OPTIMIZED_IDS] as string[] },
  lumina: { naive: [...LUMINA_NAIVE_IDS] as string[], optimized: [...LUMINA_OPTIMIZED_IDS] as string[] },
} as const;
