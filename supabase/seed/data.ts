/**
 * Seed data (owner: P1) — pure data, no I/O. Validated by `npm run db:seed:dry`.
 *
 *  - 2 agencies (fixed ids)
 *  - 40 FICTIONAL creators (GDPR Art. 9.5): c…01–12 and c…15–17 ARE mock-data's MOCK_CREATORS (UI mock === DB),
 *    the other 25 (c…13, 14, 18–40) are defined below (grouped by niche in NICHES order). 26 Wave / 14 Nova, 6–7 per niche.
 *  - overlap matrix: every same-agency pair once (a < b). Pairs among the mock creators keep the
 *    MOCK_OVERLAPS value; all others are drawn from the niche-pair ranges in ./overlaps.ts
 *    with a seeded PRNG (deterministic).
 *  - 3 demo campaigns (VOLTZ + Lumina for Wave, Trotix for Nova) + children, taken 1:1 from MOCK_CAMPAIGNS.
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
  TROTIX_NAIVE_IDS,
  TROTIX_OPTIMIZED_IDS,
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
  trotix: "d0000000-0000-4000-8000-000000000003", // Trotix (Nova), e-scooter sharing, 10.000 €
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
    tone: "apăsat, hype, glume de studio, argou de trap românesc",
    followers: 243_800,
    avgViews: 61_900,
    engagementRate: 0.066,
    rateEur: 2_300,
    audienceClusters: ["romanian_trap_fans", "bedroom_producers", "cluj_students"],
    brandSafetyScore: 79,
    bioSummary:
      "Producător de trap din Cluj care arată cum construiește drop-urile de sub-bass și transformă mesajele vocale ale fanilor în hook-uri. Se adresează studenților pasionați de rap care vor să înceapă să producă pe laptop.",
  }),
  extra(14, "wave", "music", {
    handle: "@sabina.afterhours",
    fullName: "Sabina Lungu",
    tone: "energic, strălucitor, jurnal de festival care încinge mulțimea",
    followers: 176_500,
    avgViews: 44_800,
    engagementRate: 0.071,
    rateEur: 1_750,
    audienceClusters: ["festival_goers", "nightlife_18_24", "house_techno_fans"],
    brandSafetyScore: 85,
    bioSummary:
      "DJ de house care filmează tranziții din cabină și jurnale din sezonul festivalurilor, de pe litoralul Mării Negre până în cluburile bucureștene. Urmărită de petrecăreți de 18–24 de ani în căutarea line-up-ului de weekendul viitor.",
  }),

  // ---- comedy (vlogs / sketches) ----
  extra(18, "wave", "comedy", {
    handle: "@petru.pe.scurt",
    fullName: "Petru Avram",
    tone: "sec, alert, umor de birou autoironic",
    followers: 214_300,
    avgViews: 61_300,
    engagementRate: 0.079,
    rateEur: 2_150,
    audienceClusters: ["office_humor_millennials", "bucharest_genz_memes", "young_professionals_bucharest"],
    brandSafetyScore: 87,
    bioSummary:
      "Scheciuri de treizeci de secunde despre birourile open-space, ședințele inutile și diminețile de luni din București. Tinerii profesioniști aflați la primul job în corporație se regăsesc în ele.",
  }),
  extra(19, "wave", "comedy", {
    handle: "@anca.face.fete",
    fullName: "Anca Dumitrache",
    tone: "expresiv, potrivit pentru familie, bazat pe imitații",
    followers: 187_400,
    avgViews: 55_600,
    engagementRate: 0.088,
    rateEur: 1_950,
    audienceClusters: ["family_humor_ro", "students_bucharest", "sketch_comedy_fans"],
    brandSafetyScore: 90,
    bioSummary:
      "Comediantă de personaje care le imită pe mamele românce, pe profesori și pe vecinii băgăcioși. Umor curat, pentru toată familia, distribuit deopotrivă pe grupurile de chat ale studenților și pe cele de familie.",
  }),
  extra(20, "wave", "comedy", {
    handle: "@luca.vlogheaza",
    fullName: "Luca Pavel",
    tone: "haotic, pus pe farse, energie de coleg de apartament gălăgios",
    followers: 134_900,
    avgViews: 37_200,
    engagementRate: 0.094,
    rateEur: 1_450,
    audienceClusters: ["timisoara_students", "prank_vlog_fans", "bucharest_genz_memes"],
    brandSafetyScore: 76,
    bioSummary:
      "Vloguri zilnice și farse nevinovate dintr-un apartament de studenți din Timișoara, împărțit cu colegii. Montaj alert, poante de-ale casei și un public Gen Z care votează următoarea provocare.",
  }),
  extra(21, "nova", "comedy", {
    handle: "@bunica.online",
    fullName: "Simona Lazăr",
    tone: "cald, nostalgic, personaj de bunică cu umor sec",
    followers: 264_100,
    avgViews: 81_900,
    engagementRate: 0.096,
    rateEur: 2_400,
    audienceClusters: ["family_humor_ro", "millennial_nostalgia", "sketch_comedy_fans"],
    brandSafetyScore: 95,
    bioSummary:
      "Joacă rolul unei bunici de la țară care descoperă smartphone-urile, cumpărăturile online și apelurile video. Comedie de personaj caldă și curată, îndrăgită de mileniali și de părinții lor.",
  }),
  extra(22, "nova", "comedy", {
    handle: "@corporatistul.trist",
    fullName: "Șerban Coman",
    tone: "sarcastic, melancolic, glume cu tabele de calcul",
    followers: 172_800,
    avgViews: 48_400,
    engagementRate: 0.081,
    rateEur: 1_700,
    audienceClusters: ["office_humor_millennials", "young_professionals_bucharest", "standup_fans"],
    brandSafetyScore: 89,
    bioSummary:
      "Monologuri cu umor sec din viața unui corporatist obosit: deadline-uri, team building-uri și politica de la automatul de cafea. Publicul de bază: angajați de birou de 25–34 de ani din orașele mari.",
  }),

  // ---- gaming_tech ----
  extra(23, "wave", "gaming_tech", {
    handle: "@denis.joaca",
    fullName: "Denis Florea",
    tone: "gălăgios, plin de meme, comentarii între nervi și râs",
    followers: 214_700,
    avgViews: 55_300,
    engagementRate: 0.061,
    rateEur: 2_550,
    audienceClusters: ["console_gamers", "mobile_gamers", "esports_fans"],
    brandSafetyScore: 83,
    bioSummary:
      "Clipuri de gaming pe consolă și mobil cu fail-uri amuzante, crize de nervi în ranked și turnee săptămânale cu urmăritorii. Urmărit de gameri tineri și competitivi care se joacă după ore.",
  }),
  extra(24, "wave", "gaming_tech", {
    handle: "@ana.unboxing",
    fullName: "Ana Costache",
    tone: "clar, practic, explicații tech prietenoase",
    followers: 163_200,
    avgViews: 41_700,
    engagementRate: 0.058,
    rateEur: 2_000,
    audienceClusters: ["budget_tech_shoppers", "tech_curious_women", "students_bucharest"],
    brandSafetyScore: 94,
    bioSummary:
      "Face unboxing și testează la limită telefoane, căști in-ear și laptopuri ieftine pentru studenți. Plusuri și minusuri sincere în sub un minut, pentru cei care cumpără tech cu buget redus.",
  }),
  extra(25, "wave", "gaming_tech", {
    handle: "@horia.buildeaza",
    fullName: "Horia Stanciu",
    tone: "metodic, de geek, benchmark-uri explicate calm",
    followers: 118_600,
    avgViews: 29_400,
    engagementRate: 0.067,
    rateEur: 1_500,
    audienceClusters: ["pc_builders", "pc_gamers_ro", "hardware_enthusiasts"],
    brandSafetyScore: 91,
    bioSummary:
      "Asamblează și modifică PC-uri de gaming pe cameră, de la sisteme ieftine la configurații de vitrină cu răcire pe apă, plus benchmark-uri comparative. Se adresează pasionaților de hardware care își plănuiesc următorul upgrade.",
  }),
  extra(26, "nova", "gaming_tech", {
    handle: "@vali.speedrun",
    fullName: "Valentin Ilie",
    tone: "concentrat, nostalgic, hype la vânătoare de recorduri",
    followers: 236_500,
    avgViews: 63_900,
    engagementRate: 0.062,
    rateEur: 2_500,
    audienceClusters: ["retro_gamers", "stream_viewers_night", "pc_gamers_ro"],
    brandSafetyScore: 85,
    bioSummary:
      "Face speedrun-uri pe jocuri retro de platforme și explică glitch-urile din spatele fiecărei încercări de record, plus momente din stream-urile de noapte. O comunitate de gameri nostalgici și păsări de noapte care urmăresc stream-uri.",
  }),
  extra(27, "nova", "gaming_tech", {
    handle: "@oana.gadgeturi",
    fullName: "Oana Preda",
    tone: "răbdător, fără jargon, ajutor pentru tehnologia de zi cu zi",
    followers: 127_400,
    avgViews: 34_400,
    engagementRate: 0.071,
    rateEur: 1_450,
    audienceClusters: ["smart_home_beginners", "tech_curious_women", "budget_tech_shoppers"],
    brandSafetyScore: 95,
    bioSummary:
      "Explică gadgeturi smart-home, aplicații și trucuri de telefon pentru cei care nu se pricep la tehnologie. Sfaturi pas cu pas, fără jargon, pentru familii tinere și pentru cei care își cumpără primul gadget.",
  }),

  // ---- fitness_sports ----
  extra(28, "wave", "fitness_sports", {
    handle: "@carla.streetworkout",
    fullName: "Carla Tudose",
    tone: "exigent dar cald, optimist, bazat pe provocări",
    followers: 178_600,
    avgViews: 50_200,
    engagementRate: 0.078,
    rateEur: 2_300,
    audienceClusters: ["calisthenics_bucharest", "street_workout_fans", "gym_beginners"],
    brandSafetyScore: 92,
    bioSummary:
      "Sportivă de calisthenics din parcurile de street workout ale Bucureștiului: progresii la tracțiuni, exerciții de stat în mâini și provocări de 30 de zile. Motivează începătorii care vor să prindă forță fără abonament la sală.",
  }),
  extra(29, "wave", "fitness_sports", {
    handle: "@mihnea.pe.munte",
    fullName: "Mihnea Oprea",
    tone: "calm, aventuros, povestitor îndrăgostit de natură",
    followers: 142_900,
    avgViews: 39_600,
    engagementRate: 0.083,
    rateEur: 1_900,
    audienceClusters: ["trail_runners", "hikers_carpathians", "running_community"],
    brandSafetyScore: 96,
    bioSummary:
      "Alergător de trail și ghid montan din Brașov care postează alergări pe creste, verificări de echipament și drumeții la răsărit în Carpați. Urmărit de iubitorii de natură care își plănuiesc evadările de weekend.",
  }),
  extra(30, "wave", "fitness_sports", {
    handle: "@irina.mobility",
    fullName: "Irina Sandu",
    tone: "blând, liniștitor, cu bază de kinetoterapie",
    followers: 97_800,
    avgViews: 26_900,
    engagementRate: 0.089,
    rateEur: 1_350,
    audienceClusters: ["office_workers_wellness", "yoga_pilates_home", "healthy_eating_ro"],
    brandSafetyScore: 97,
    bioSummary:
      "Rutine de mobilitate, yoga și pilates de zece minute pentru cei care stau toată ziua la birou. Îndrumare calmă, cu bază de kinetoterapie, pentru angajații de birou cu spatele înțepenit.",
  }),
  extra(31, "nova", "fitness_sports", {
    handle: "@fotbal.cu.cezar",
    fullName: "Cezar Voicu",
    tone: "plin de tachinări, competitiv, antrenor pe teren",
    followers: 218_900,
    avgViews: 66_800,
    engagementRate: 0.079,
    rateEur: 2_350,
    audienceClusters: ["amateur_football", "five_a_side_players", "football_fans_ro"],
    brandSafetyScore: 87,
    bioSummary:
      "Antrenor de fotbal amator care postează exerciții de tehnică, faze din meciuri de minifotbal și provocări la transversală cu echipa lui de amatori de duminică. Foarte urmărit de tinerii care joacă fotbal cu prietenii.",
  }),

  // ---- beauty_lifestyle ----
  extra(32, "wave", "beauty_lifestyle", {
    handle: "@teodora.thrift",
    fullName: "Teodora Nistor",
    tone: "efervescent, econom, soră mai mare pricepută la stil",
    followers: 221_500,
    avgViews: 60_800,
    engagementRate: 0.082,
    rateEur: 2_150,
    audienceClusters: ["thrift_fashion_hunters", "grwm_viewers", "cluj_students"],
    brandSafetyScore: 90,
    bioSummary:
      "Haul-uri din second-hand, provocări de ținute sub 100 de lei și clipuri get-ready-with-me din Cluj. Îi inspiră pe studenți să-și construiască garderoba din comori second-hand.",
  }),
  extra(33, "wave", "beauty_lifestyle", {
    handle: "@patri.makeup",
    fullName: "Patricia Ursu",
    tone: "îndrăzneț, glam, voce de tutorial sigură pe sine",
    followers: 168_900,
    avgViews: 47_500,
    engagementRate: 0.085,
    rateEur: 1_700,
    audienceClusters: ["makeup_enthusiasts", "festival_looks", "beauty_genz_women"],
    brandSafetyScore: 88,
    bioSummary:
      "Makeup artist care creează transformări îndrăznețe, look-uri de festival cu sclipici și remedieri rapide pentru greșelile de zi cu zi. Publicul ei Gen Z recreează look-urile și o etichetează în rezultate.",
  }),
  extra(34, "wave", "beauty_lifestyle", {
    handle: "@sara.slowliving",
    fullName: "Sara Dinu",
    tone: "senin, primitor, atent la prezent",
    followers: 104_300,
    avgViews: 30_200,
    engagementRate: 0.092,
    rateEur: 1_150,
    audienceClusters: ["slow_living_home", "self_care_routines", "bucharest_lifestyle"],
    brandSafetyScore: 96,
    bioSummary:
      "Dimineți fără grabă, sesiuni de pus casa în ordine și ritualuri simple de îngrijire de sine, filmate într-un apartament dintr-un oraș mic. Un colț de liniște pentru tinerele care vor să se relaxeze după muncă.",
  }),
  extra(35, "nova", "beauty_lifestyle", {
    handle: "@iris.unghii",
    fullName: "Iris Bejan",
    tone: "jucăuș, îndemânatic, prim-planuri relaxante",
    followers: 203_700,
    avgViews: 58_100,
    engagementRate: 0.084,
    rateEur: 1_900,
    audienceClusters: ["nail_art_fans", "budget_glam", "beauty_genz_women"],
    brandSafetyScore: 91,
    bioSummary:
      "Nail artist autodidactă din Iași care postează prim-planuri relaxante cu nail art și tutoriale de salon acasă, cu buget mic. Publicul e format mai ales din tinere care își fac singure manichiura.",
  }),
  extra(36, "nova", "beauty_lifestyle", {
    handle: "@tibi.grooming",
    fullName: "Tiberiu Albu",
    tone: "direct, glume de frizerie",
    followers: 121_600,
    avgViews: 33_800,
    engagementRate: 0.076,
    rateEur: 1_250,
    audienceClusters: ["mens_grooming", "barbershop_culture", "skincare_beginners"],
    brandSafetyScore: 93,
    bioSummary:
      "Frizer din Oradea care postează tutoriale de fade, îngrijirea bărbii și noțiuni de skincare pentru bărbați, fără fițe. Se adresează băieților care își construiesc prima rutină de îngrijire.",
  }),

  // ---- food_street (the bridge niche) ----
  extra(37, "wave", "food_street", {
    handle: "@gratar.la.bloc",
    fullName: "Bogdan Enache",
    tone: "jovial, cu miros de fum, glume de tată în weekend",
    followers: 208_400,
    avgViews: 67_000,
    engagementRate: 0.087,
    rateEur: 2_050,
    audienceClusters: ["bbq_grill_fans", "street_food_lovers", "weekend_market_goers"],
    brandSafetyScore: 84,
    bioSummary:
      "Maestru al grătarului de pe balcon care reface acasă clasicele street-food: burgeri, mici și lipii pe cărbuni. Distracție culinară de weekend pentru iubitorii de carne și obișnuiții piețelor.",
  }),
  extra(38, "wave", "food_street", {
    handle: "@clujeanca.flamanda",
    fullName: "Larisa Pop",
    tone: "curios, optimist, note sincere",
    followers: 171_300,
    avgViews: 54_000,
    engagementRate: 0.09,
    rateEur: 1_750,
    audienceClusters: ["cluj_foodies", "brunch_cafe_hoppers", "budget_students"],
    brandSafetyScore: 93,
    bioSummary:
      "Gustă tot ce găsește prin piețele de mâncare, locurile de brunch și cantinele studențești din Cluj, dând fiecărei îmbucături o notă din zece. Studenții și tinerii profesioniști o ascultă când aleg unde să mănânce în weekend.",
  }),
  extra(39, "wave", "food_street", {
    handle: "@noaptea.shaorma",
    fullName: "Robert Iacob",
    tone: "amuzant și somnoros, pofte nefiltrate de după petrecere",
    followers: 126_800,
    avgViews: 38_900,
    engagementRate: 0.097,
    rateEur: 1_400,
    audienceClusters: ["late_night_eats", "nightlife_18_24", "timisoara_students"],
    brandSafetyScore: 78,
    bioSummary:
      "Recenzează shaorma de noapte, felii de pizza și chioșcuri de kebab după o seară în oraș, în Timișoara. Verdicte sincere, pe jumătate adormite, pentru studenții cu pofte de după petrecere.",
  }),
  extra(40, "nova", "food_street", {
    handle: "@piata.cu.gust",
    fullName: "Camelia Roșu",
    tone: "cald, tradițional, gătit cu povești",
    followers: 157_300,
    avgViews: 50_600,
    engagementRate: 0.091,
    rateEur: 1_650,
    audienceClusters: ["farmers_market_shoppers", "traditional_recipes_fans", "street_food_lovers"],
    brandSafetyScore: 97,
    bioSummary:
      "Face cumpărături în piețele de producători din Sibiu și transformă produsele de sezon în variante moderne ale gustărilor stradale tradiționale. Îndrăgită de bucătarii amatori atenți la ingredientele locale.",
  }),
];

/** 40 creators in id order: MOCK_CREATORS (c…01–12, 15–17, identical objects) + EXTRA_CREATORS. */
export const SEED_CREATORS: CreatorProfile[] = [...MOCK_CREATORS, ...EXTRA_CREATORS].sort((p, q) =>
  p.id < q.id ? -1 : p.id > q.id ? 1 : 0,
);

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
    brandStatus: cc.brandStatus,
  })),
);

/** deliverables rows e0000000-… (VOLTZ: Radu rejected then approved, Alex waiting for the agency; Lumina: Eliza waiting for the brand). */
export const SEED_DELIVERABLES: DeliverableItem[] = MOCK_CAMPAIGNS.flatMap((c) => c.deliverables);

/* ================================================================== */
/* Demo mixes (P3 Cached Safe Fallback uses the same ids)              */
/* ================================================================== */
export const DEMO_MIXES = {
  voltz: { naive: [...VOLTZ_NAIVE_IDS] as string[], optimized: [...VOLTZ_OPTIMIZED_IDS] as string[] },
  lumina: { naive: [...LUMINA_NAIVE_IDS] as string[], optimized: [...LUMINA_OPTIMIZED_IDS] as string[] },
  trotix: { naive: [...TROTIX_NAIVE_IDS] as string[], optimized: [...TROTIX_OPTIMIZED_IDS] as string[] },
} as const;
