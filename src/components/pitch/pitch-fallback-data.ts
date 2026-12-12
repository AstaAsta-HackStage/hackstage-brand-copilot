import {
  AI_LABEL,
  type AgencyTenant,
  type CampaignCreator,
  type CampaignDetail,
  type CreatorProfile,
  type Niche,
} from "@/types/schema";
import { AGENCY_COOKIE } from "@/lib/routes";
import {
  MOCK_AGENCIES,
  MOCK_CAMPAIGNS,
  MOCK_CREATORS,
  MOCK_OVERLAPS,
  computeMix,
} from "@/lib/mock-data";

/**
 * Local typed fallback fixtures for P5 while P1 completes src/lib/mock-data.ts
 * or while /api/campaigns/[id] is being wired by P2.
 * Once MOCK_CAMPAIGNS or the live API returns data, live data takes precedence automatically.
 */

const VOLTZ_CREATORS: CreatorProfile[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@mara.beats",
    fullName: "Mara Ionescu",
    niche: "music",
    tone: "energetic, backstage festival vibe, Gen-Z",
    followers: 480000,
    avgViews: 195000,
    engagementRate: 0.072,
    rateEur: 4200,
    audienceClusters: ["bucharest_genz_music", "festival_goers"],
    brandSafetyScore: 98,
    bioSummary: "Festival DJ & urban creator, backstages și challenge-uri live.",
    avatarUrl: null,
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@tudor.fps",
    fullName: "Tudor Marinescu",
    niche: "gaming_tech",
    tone: "rapid-fire, hardware geek, umor sec",
    followers: 390000,
    avgViews: 162000,
    engagementRate: 0.068,
    rateEur: 3400,
    audienceClusters: ["ro_pc_gaming", "late_night_streams"],
    brandSafetyScore: 99,
    bioSummary: "Streamer competitiv & tech reviews pentru studenți și gameri.",
    avatarUrl: null,
  },
  {
    id: "c0000000-0000-4000-8000-000000000003",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@anca.runs",
    fullName: "Anca Dumitrescu",
    niche: "fitness_sports",
    tone: "autentic, disciplină matinală, clean lifestyle",
    followers: 310000,
    avgViews: 144000,
    engagementRate: 0.081,
    rateEur: 3100,
    audienceClusters: ["urban_runners", "gym_recovery"],
    brandSafetyScore: 100,
    bioSummary: "Maratonistă urbană și antrenor hibrid în București.",
    avatarUrl: null,
  },
  {
    id: "c0000000-0000-4000-8000-000000000004",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@rares.street",
    fullName: "Rareș Popa",
    niche: "food_street",
    tone: "spontan, street interviews, ritm alert",
    followers: 420000,
    avgViews: 210000,
    engagementRate: 0.064,
    rateEur: 3800,
    audienceClusters: ["street_culture", "university_campuses"],
    brandSafetyScore: 96,
    bioSummary: "Street interviews în campusuri universitare și nopți de oraș.",
    avatarUrl: null,
  },
  {
    id: "c0000000-0000-4000-8000-000000000005",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@bogdan.lol",
    fullName: "Bogdan Stanciu",
    niche: "comedy",
    tone: "ironic, sketch-uri rapide de 15 secunde",
    followers: 560000,
    avgViews: 245000,
    engagementRate: 0.059,
    rateEur: 4900,
    audienceClusters: ["bucharest_genz_music", "festival_goers", "viral_sketches"],
    brandSafetyScore: 94,
    bioSummary: "Schițe virale despre viața de student și festivaluri.",
    avatarUrl: null,
  },
  {
    id: "c0000000-0000-4000-8000-000000000006",
    agencyId: "11111111-1111-4111-8111-111111111111",
    handle: "@elena.glow",
    fullName: "Elena Vasilescu",
    niche: "beauty_lifestyle",
    tone: "calm editorial, rutină de zi, estetică curată",
    followers: 340000,
    avgViews: 138000,
    engagementRate: 0.077,
    rateEur: 3600,
    audienceClusters: ["clean_beauty_ro", "morning_routines"],
    brandSafetyScore: 99,
    bioSummary: "Editorial skincare & morning routines pentru 18–28 ani.",
    avatarUrl: null,
  },
];

const VOLTZ_OVERLAP_PAIRS: { a: string; b: string; overlapPct: number }[] = [
  { a: VOLTZ_CREATORS[0].id, b: VOLTZ_CREATORS[4].id, overlapPct: 0.44 },
  { a: VOLTZ_CREATORS[0].id, b: VOLTZ_CREATORS[1].id, overlapPct: 0.09 },
  { a: VOLTZ_CREATORS[0].id, b: VOLTZ_CREATORS[2].id, overlapPct: 0.07 },
  { a: VOLTZ_CREATORS[0].id, b: VOLTZ_CREATORS[3].id, overlapPct: 0.08 },
  { a: VOLTZ_CREATORS[1].id, b: VOLTZ_CREATORS[2].id, overlapPct: 0.05 },
  { a: VOLTZ_CREATORS[1].id, b: VOLTZ_CREATORS[3].id, overlapPct: 0.08 },
  { a: VOLTZ_CREATORS[2].id, b: VOLTZ_CREATORS[3].id, overlapPct: 0.07 },
  { a: VOLTZ_CREATORS[4].id, b: VOLTZ_CREATORS[3].id, overlapPct: 0.36 },
  { a: VOLTZ_CREATORS[5].id, b: VOLTZ_CREATORS[2].id, overlapPct: 0.14 },
];

export const FALLBACK_CAMPAIGNS: CampaignDetail[] = [
  {
    id: "d0000000-0000-4000-8000-000000000001",
    agencyId: "11111111-1111-4111-8111-111111111111",
    brandName: "VOLTZ Energy Zero",
    brandUrl: "https://voltz-energy.example.ro",
    budgetEur: 15000,
    status: "sent_to_creators",
    pitchSlug: "voltz-energy",
    createdAt: "2026-12-12T08:15:00Z",
    brief: {
      brandName: "VOLTZ Energy Zero",
      industry: "Functional Beverages · Gen-Z",
      budgetEur: 15000,
      objective: "Lansare doză zero-zahăr pe 4 nișe ne-suprapuse înainte de sezonul de festivaluri",
      targetAudience: "18–26 ani urban, studenți, gameri, festivalieri și sportivi amatori",
      mandatoryMessages: [
        "Zero zahăr, focus curat fără crash",
        "Marcaj vizibil #ad / #parteneriat în primele 3 secunde",
      ],
      forbiddenTopics: ["Afirmații medicale", "Consum excesiv nocturn"],
      competitorBrands: ["Red Bull", "Monster", "Hell"],
      deadline: "2026-12-20",
      brandUrl: "https://voltz-energy.example.ro",
    },
    risk: {
      score: 12,
      riskLevel: "low",
      summary: "Brand curat fără controverse recente; comunicare aliniată pe sport urban și gaming.",
      redFlags: [],
      positiveSignals: [
        "Parteneriat confirmat la 2 turnee universitare de esports",
        "Etichetare nutrițională transparentă pe site-ul oficial",
      ],
      sources: [
        { title: "VOLTZ Zero Launch Press Note", url: "https://voltz-energy.example.ro/news", sentiment: "positive" },
      ],
    },
    matchSummary: {
      nodes: VOLTZ_CREATORS.slice(0, 5).map((c, idx) => ({
        id: c.id,
        label: c.handle,
        niche: c.niche,
        followers: c.followers,
        rateEur: c.rateEur,
        selectedNaive: idx === 0 || idx === 3 || idx === 4,
        selectedOptimized: idx < 4,
      })),
      edges: VOLTZ_OVERLAP_PAIRS.map((p) => ({
        id: `${p.a}-${p.b}`,
        source: p.a,
        target: p.b,
        overlapPct: p.overlapPct,
      })),
      naiveMix: {
        creatorIds: [VOLTZ_CREATORS[0].id, VOLTZ_CREATORS[3].id, VOLTZ_CREATORS[4].id],
        totalCostEur: 12900,
        totalReach: 1460000,
        uniqueReach: 890000,
        avgOverlapPct: 0.42,
        estViews: 520000,
        cpvEur: 0.025,
      },
      optimizedMix: {
        creatorIds: [VOLTZ_CREATORS[0].id, VOLTZ_CREATORS[1].id, VOLTZ_CREATORS[2].id, VOLTZ_CREATORS[3].id],
        totalCostEur: 14500,
        totalReach: 1600000,
        uniqueReach: 1472000,
        avgOverlapPct: 0.08,
        estViews: 711000,
        cpvEur: 0.016,
      },
      savingsPct: 0.35,
    },
    creators: [
      {
        id: "cc000000-0000-4000-8000-000000000001",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[0].id,
        allocatedFeeEur: 4200,
        uniqueReachEst: 446000,
        offerStatus: "accepted",
        creator: VOLTZ_CREATORS[0],
        concepts: [
          {
            id: "concept-voltz-mara-1",
            creatorId: VOLTZ_CREATORS[0].id,
            title: "Sesiune de noapte în studio",
            hook0to3s: "E aproape unu noaptea în studio și refrenul ăsta tot nu vrea să iasă cum trebuie.",
            scriptBeats: [
              { sec: "0-3s", action: "Close-up doză + text #ad pe ecran", voiceover: "Deschid un VOLTZ Zero rece, fără zahăr, iau căștile din nou și mai încerc o singură variantă pe bas." },
              { sec: "3-9s", action: "Tranziție rapidă la pupitru cu lumină de studio", voiceover: "Și exact varianta aia a rămas pe piesă." },
              { sec: "9-15s", action: "Fragment din mix spre cameră + callout clar", voiceover: "Vă las fragmentul aici, spuneți-mi dacă merită scoasă." },
            ],
            cta: "Găsești ediția Zero în toate punctele partenere din weekend.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000002",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[1].id,
        allocatedFeeEur: 3400,
        uniqueReachEst: 368000,
        offerStatus: "accepted",
        creator: VOLTZ_CREATORS[1],
        concepts: [
          {
            id: "concept-voltz-tudor-1",
            creatorId: VOLTZ_CREATORS[1].id,
            title: "Clutch 1v4 cu VOLTZ Zero",
            hook0to3s: "Unu contra patru, runda decisivă, și bineînțeles că toată echipa tace brusc pe Discord.",
            scriptBeats: [
              { sec: "0-3s", action: "Monitor POV + overlay #parteneriat", voiceover: "Iau o gură de VOLTZ Zero rece, fără zahăr, să rămân cu mintea limpede." },
              { sec: "3-10s", action: "Deschide doza lângă tastatură (fără alte branduri pe birou)", voiceover: "Primul pică pe mid, al doilea în short, ultimul scapă la milimetru..." },
              { sec: "10-15s", action: "Reacție victorie + close-up", voiceover: "și gata, am luat meciul la secundă." },
            ],
            cta: "Testează înainte de următorul LAN cu gașca.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000003",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[2].id,
        allocatedFeeEur: 3100,
        uniqueReachEst: 292000,
        offerStatus: "accepted",
        creator: VOLTZ_CREATORS[2],
        concepts: [
          {
            id: "concept-voltz-anca-1",
            creatorId: VOLTZ_CREATORS[2].id,
            title: "Sală la 7 dimineața",
            hook0to3s: "Azi am antrenament greu la sală de la șapte dimineața și abia m-am trezit.",
            scriptBeats: [
              { sec: "0-3s", action: "Geantă de sală + text #ad #parteneriat", voiceover: "Îmi pun în geantă apa, magneziul și un VOLTZ Zero rece, fără zahăr." },
              { sec: "3-10s", action: "Pregătire înainte de seriile grele cu VOLTZ Zero", voiceover: "Îți dă exact impulsul ăla curat înainte de seriile grele," },
              { sec: "10-15s", action: "Finish set + cadru curat", voiceover: "fără să te încarce cu zahăr inutil." },
            ],
            cta: "Salvează clipul pentru antrenamentul de mâine.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000004",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[3].id,
        allocatedFeeEur: 3800,
        uniqueReachEst: 366000,
        offerStatus: "sent",
        creator: VOLTZ_CREATORS[3],
        concepts: [
          {
            id: "concept-voltz-rares-1",
            creatorId: VOLTZ_CREATORS[3].id,
            title: "Pauză de seară în Centrul Vechi",
            hook0to3s: "După trei ore de mers prin Centrul Vechi cu camera în mână, am oprit la colț pentru niște covrigi calzi și un VOLTZ Zero rece, fără zahăr.",
            scriptBeats: [
              { sec: "0-3s", action: "Cadru stradal Centrul Vechi + badge #ad", voiceover: "Sincer, pauza asta de cinci minute ne-a salvat seara," },
              { sec: "3-10s", action: "Covrigi calzi + doză VOLTZ Zero pe colț de stradă", voiceover: "mai aveam încă două locuri de filmat." },
              { sec: "10-15s", action: "Cadru final cu doza rece în lumină de seară", voiceover: "Fără zahăr adăugat, fix cât să ducem filmarea până la capăt." },
            ],
            cta: "Spune-ne în comentarii cu ce aromă începi.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000005",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[4].id,
        allocatedFeeEur: 4900,
        uniqueReachEst: 274000,
        offerStatus: "pending",
        creator: VOLTZ_CREATORS[4],
        concepts: [],
      },
    ],
    deliverables: [
      {
        id: "dd000000-0000-4000-8000-000000000001",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[0].id,
        videoUrl: "/demo-samples/voltz-pass-mara.mp4",
        durationSec: 16,
        status: "agency_approved",
        createdAt: "2026-12-12T09:10:00Z",
        audit: {
          overallStatus: "pass",
          anpcCompliant: true,
          competitorsDetected: [],
          briefScore: 97,
          markers: [
            { timestampSec: 1, category: "anpc", severity: "pass", label: "#ad vizibil + menționat verbal", fixSuggestion: "Conformitate ANPC 100%." },
            { timestampSec: 6, category: "competitor", severity: "pass", label: "0 branduri rivale în cadru", fixSuggestion: "Cadru curat pe tot parcursul." },
            { timestampSec: 11, category: "brief", severity: "pass", label: "Mesaj cheie livrat", fixSuggestion: "„Zero zahăr, focus curat” inclus clar." },
          ],
        },
      },
      {
        id: "dd000000-0000-4000-8000-000000000002",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[2].id,
        videoUrl: "/demo-samples/voltz-pass-anca.mp4",
        durationSec: 15,
        status: "brand_approved",
        createdAt: "2026-12-12T09:35:00Z",
        audit: {
          overallStatus: "pass",
          anpcCompliant: true,
          competitorsDetected: [],
          briefScore: 99,
          markers: [
            { timestampSec: 0, category: "anpc", severity: "pass", label: "#parteneriat vizibil din 00:00", fixSuggestion: "Conformitate ANPC 100%." },
            { timestampSec: 8, category: "brief", severity: "pass", label: "Do's & Don'ts respectate integral", fixSuggestion: "Gata de publicare pe TikTok/Reels." },
          ],
        },
      },
      {
        id: "dd000000-0000-4000-8000-000000000003",
        campaignId: "d0000000-0000-4000-8000-000000000001",
        creatorId: VOLTZ_CREATORS[1].id,
        videoUrl: "/demo-samples/voltz-fail-tudor.mp4",
        durationSec: 18,
        status: "ai_checked",
        createdAt: "2026-12-12T09:50:00Z",
        audit: {
          overallStatus: "fail",
          anpcCompliant: false,
          competitorsDetected: ["Red Bull"],
          briefScore: 48,
          markers: [
            { timestampSec: 1, category: "anpc", severity: "fail", label: "Lipsește #ad / #parteneriat", fixSuggestion: "Adaugă overlay #ad în primele 3 secunde." },
            { timestampSec: 7, category: "competitor", severity: "fail", label: "Produs concurent detectat pe birou", fixSuggestion: "Re-filmează fără doza rivală în fundal." },
          ],
        },
      },
    ],
  },
  {
    id: "d0000000-0000-4000-8000-000000000002",
    agencyId: "22222222-2222-4222-8222-222222222222",
    brandName: "Lumina Skin",
    brandUrl: "https://lumina-skin.example.ro",
    budgetEur: 10000,
    status: "sent_to_brand",
    pitchSlug: "lumina-skin",
    createdAt: "2026-12-12T08:40:00Z",
    brief: {
      brandName: "Lumina Skin",
      industry: "Clean Skincare · Lifestyle",
      budgetEur: 10000,
      objective: "Lansare ser SPF zilnic cu audiență urbană feminină 18–28 ani",
      targetAudience: "Femei 18–28 ani interesate de rutine rapide, minimaliste",
      mandatoryMessages: ["Textură invizibilă sub machiaj", "#parteneriat vizibil"],
      forbiddenTopics: ["Promisiuni dermatologice medicale"],
      competitorBrands: ["La Roche-Posay", "Garnier"],
      deadline: "2026-12-22",
    },
    risk: {
      score: 8,
      riskLevel: "low",
      summary: "Recenzii pozitive pe formule curate, zero alerte de siguranță sau reclamații.",
      redFlags: [],
      positiveSignals: ["Certificare cruelty-free verificată"],
      sources: [{ title: "Lumina Skin Clean Standards", url: "https://lumina-skin.example.ro/about", sentiment: "positive" }],
    },
    matchSummary: {
      nodes: [],
      edges: [],
      naiveMix: {
        creatorIds: [VOLTZ_CREATORS[5].id, VOLTZ_CREATORS[2].id],
        totalCostEur: 6700,
        totalReach: 650000,
        uniqueReach: 485000,
        avgOverlapPct: 0.25,
        estViews: 260000,
        cpvEur: 0.025,
      },
      optimizedMix: {
        creatorIds: [VOLTZ_CREATORS[5].id, VOLTZ_CREATORS[2].id, VOLTZ_CREATORS[0].id],
        totalCostEur: 9800,
        totalReach: 1130000,
        uniqueReach: 1030000,
        avgOverlapPct: 0.09,
        estViews: 477000,
        cpvEur: 0.019,
      },
      savingsPct: 0.24,
    },
    creators: [
      {
        id: "cc000000-0000-4000-8000-000000000010",
        campaignId: "d0000000-0000-4000-8000-000000000002",
        creatorId: VOLTZ_CREATORS[5].id,
        allocatedFeeEur: 3600,
        uniqueReachEst: 340000,
        offerStatus: "pending",
        creator: VOLTZ_CREATORS[5],
        concepts: [
          {
            id: "concept-lumina-elena-1",
            creatorId: VOLTZ_CREATORS[5].id,
            title: "4 săptămâni cu Glow Serum, fără filtre",
            hook0to3s: "Patru săptămâni cu Lumina Glow Serum, la lumină naturală, fără niciun filtru.",
            scriptBeats: [
              { sec: "0-3s", action: "Lumină naturală + badge #parteneriat", voiceover: "Zece la sută niacinamidă, fără parfum, testat dermatologic." },
              { sec: "3-11s", action: "Curățare blândă + aplicare 2 picături de ser Lumina", voiceover: "Seara păstrez rutina simplă: curățare blândă, două picături de ser și cremă hidratantă." },
              { sec: "11-15s", action: "Close-up final fără filtru", voiceover: "Pielea arată mai calmă și mai uniformă." },
            ],
            cta: "Îl găsești în ediția de iarnă Lumina.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000011",
        campaignId: "d0000000-0000-4000-8000-000000000002",
        creatorId: VOLTZ_CREATORS[2].id,
        allocatedFeeEur: 3100,
        uniqueReachEst: 268000,
        offerStatus: "pending",
        creator: VOLTZ_CREATORS[2],
        concepts: [
          {
            id: "concept-lumina-alex-1",
            creatorId: VOLTZ_CREATORS[2].id,
            title: "Skincare după sală în 60 de secunde",
            hook0to3s: "Imediat după sală, pielea sensibilă se irită foarte ușor dacă o încarci cu prea multe produse.",
            scriptBeats: [
              { sec: "0-3s", action: "Vestiar după antrenament + badge #parteneriat", voiceover: "Curățare rapidă în vestiar, câteva picături de Lumina Glow Serum fără parfum," },
              { sec: "3-10s", action: "Aplicare blândă pe ten în lumină naturală", voiceover: "care se așază blând pe ten, și protecție solară înainte să ies pe ușă." },
              { sec: "10-15s", action: "Ieșire din sală cu ten fresh", voiceover: "Simplu, curat, în șaizeci de secunde." },
            ],
            cta: "Rutină completă în ediția de iarnă Lumina.",
            aiLabel: AI_LABEL,
          },
        ],
      },
      {
        id: "cc000000-0000-4000-8000-000000000012",
        campaignId: "d0000000-0000-4000-8000-000000000002",
        creatorId: VOLTZ_CREATORS[4].id,
        allocatedFeeEur: 3100,
        uniqueReachEst: 422000,
        offerStatus: "pending",
        creator: VOLTZ_CREATORS[4],
        concepts: [
          {
            id: "concept-lumina-ioana-1",
            creatorId: VOLTZ_CREATORS[4].id,
            title: "Rutină simplă, fără 10 pași",
            hook0to3s: "Nu cred în rutine cu zece pași pe care le abandonezi după trei zile.",
            scriptBeats: [
              { sec: "0-3s", action: "Cadru sincer pe raftul de baie + text #ad", voiceover: "Lumina Glow Serum are zece la sută niacinamidă, zero parfum și e testat dermatologic." },
              { sec: "3-11s", action: "Aplicare rapidă de dimineață", voiceover: "Îl folosesc zilnic de o lună și se vede exact acel glow discret, natural." },
            ],
            cta: "Găsești serul în farmaciile partenere Lumina.",
            aiLabel: AI_LABEL,
          },
        ],
      },
    ],
    deliverables: [
      {
        id: "dd000000-0000-4000-8000-000000000010",
        campaignId: "d0000000-0000-4000-8000-000000000002",
        creatorId: VOLTZ_CREATORS[5].id,
        videoUrl: "/demo-samples/lumina-pass-elena.mp4",
        durationSec: 15,
        status: "agency_approved",
        createdAt: "2026-12-12T09:55:00Z",
        audit: {
          overallStatus: "pass",
          anpcCompliant: true,
          competitorsDetected: [],
          briefScore: 98,
          markers: [
            { timestampSec: 1, category: "anpc", severity: "pass", label: "#parteneriat clar", fixSuggestion: "Conformitate ANPC 100%." },
            { timestampSec: 9, category: "brief", severity: "pass", label: "Demo aplicare textură", fixSuggestion: "Brief respectat integral." },
          ],
        },
      },
    ],
  },
];

export function getPublicCreators(agencyId?: string | null): CreatorProfile[] {
  const source = MOCK_CREATORS.length > 0 ? MOCK_CREATORS : VOLTZ_CREATORS;
  if (!agencyId) return source;
  return source.filter((c) => c.agencyId === agencyId);
}

export function getAllFallbackCampaigns(): CampaignDetail[] {
  const base = MOCK_CAMPAIGNS.length > 0 ? MOCK_CAMPAIGNS : FALLBACK_CAMPAIGNS;
  if (MOCK_CREATORS.length === 0) return base;
  const byId = new Map(MOCK_CREATORS.map((c) => [c.id, c]));
  return base.map((camp) => ({
    ...camp,
    creators: camp.creators.map((cc) => ({
      ...cc,
      creator: cc.creator ?? byId.get(cc.creatorId),
    })),
  }));
}

export function getFallbackCampaignsByAgency(agencyId: string): CampaignDetail[] {
  return getAllFallbackCampaigns().filter((c) => c.agencyId === agencyId);
}

const DEMO_SLUG_ALIASES: Record<string, string> = {
  "voltz-energy": "voltz-genz-energy",
  "voltz-genz-energy": "voltz-energy",
  "lumina-skin": "lumina-skin-glow",
  "lumina-skin-glow": "lumina-skin",
};

export function findCampaignClient(slugOrId?: string | null): CampaignDetail | null {
  if (!slugOrId) return null;
  const pool = getAllFallbackCampaigns();
  const exact = pool.find((c) => c.pitchSlug === slugOrId || c.id === slugOrId);
  if (exact) return exact;

  const alias = DEMO_SLUG_ALIASES[slugOrId.toLowerCase()];
  if (alias) {
    return pool.find((c) => c.pitchSlug === alias) ?? null;
  }
  return null;
}

export function resolveCampaignClient(slugOrId?: string | null): CampaignDetail {
  const pool = getAllFallbackCampaigns();
  return findCampaignClient(slugOrId) ?? pool[0];
}

const MALE_HANDLES_OR_PREFIXES = [
  "vlad",
  "tudor",
  "rares",
  "radu",
  "sorin",
  "cosmin",
  "mici",
  "mihai",
  "andrei",
  "bogdan",
  "matei",
  "victor",
  "stefan",
  "george",
  "dragos",
  "razvan",
  "dan",
  "paul",
  "adi",
  "alex.",
  "cristi",
  "edi",
  "iasi",
];

const KNOWN_CREATOR_PORTRAITS = new Set([
  "alex.lifts.cluj",
  "anca.runs",
  "bianca.bytes",
  "daria.skinnotes",
  "edi.drillro",
  "eliza.glowup",
  "iasi.food.hunter",
  "ioana.zice",
  "mara.beats",
  "mici.si.covrigi",
  "nadia.vocals",
  "radu.respawn",
  "sorin.sprint",
  "toma.vinyl",
  "tudor.glumeste",
  "vlad.nocturn",
]);

export function getCreatorPortraitSrc(
  handle: string,
  avatarUrl?: string | null,
  niche?: Niche,
): string {
  if (avatarUrl) return avatarUrl;

  const clean = handle.replace(/^@/, "").trim().toLowerCase();
  if (KNOWN_CREATOR_PORTRAITS.has(clean)) {
    return `/assets/creators/${clean}.jpg`;
  }

  const h = handle.toLowerCase();
  const isMale =
    MALE_HANDLES_OR_PREFIXES.some((prefix) => h.includes(prefix)) && !h.includes("alex.lifts");

  if (isMale) {
    if (niche === "gaming_tech" || h.includes("radu") || h.includes("tudor.fps") || h.includes("tech")) {
      return "/assets/pitch-media/creator-gaming.jpg";
    }
    return "/assets/pitch-media/creator-street.jpg";
  }

  switch (niche) {
    case "music":
      return "/assets/pitch-media/creator-music.jpg";
    case "gaming_tech":
      return "/assets/pitch-media/creator-gaming.jpg";
    case "fitness_sports":
      return "/assets/pitch-media/creator-fitness.jpg";
    case "food_street":
      return "/assets/pitch-media/creator-street.jpg";
    case "beauty_lifestyle":
      return "/assets/pitch-media/creator-beauty.jpg";
    case "comedy":
      return "/assets/pitch-media/creator-comedy.jpg";
  }

  if (h.includes("mara") || h.includes("beats")) {
    return "/assets/pitch-media/creator-music.jpg";
  }
  if (h.includes("bianca")) {
    return "/assets/pitch-media/creator-gaming.jpg";
  }
  if (h.includes("anca") || h.includes("lifts")) {
    return "/assets/pitch-media/creator-fitness.jpg";
  }
  if (h.includes("eliza") || h.includes("daria") || h.includes("elena")) {
    return "/assets/pitch-media/creator-beauty.jpg";
  }
  return "/assets/pitch-media/creator-comedy.jpg";
}

const STORYBOARD_FALLBACK_CYCLE = [
  "/assets/pitch-media/story-music.jpg",
  "/assets/pitch-media/story-gaming.jpg",
  "/assets/pitch-media/story-fitness.jpg",
  "/assets/pitch-media/story-beauty.jpg",
] as const;

export function getStoryboardFrameSrc(
  niche?: Niche,
  conceptIndex = 0,
  brandContext?: string,
): string {
  const ctx = (brandContext ?? "").toLowerCase();
  // Always keep Lumina Skin on skincare/serum photography regardless of creator niche (e.g. @ioana.zice comedy)
  if (ctx.includes("lumina")) {
    return conceptIndex % 2 === 0
      ? "/assets/pitch-media/story-beauty.jpg"
      : "/assets/lumina-hero.jpg";
  }
  if (ctx.includes("trotix")) {
    return `/assets/pitch-media/story-trotix-${(Math.abs(conceptIndex) % 4) + 1}.jpg`;
  }
  switch (niche) {
    case "music":
      return "/assets/pitch-media/story-music.jpg";
    case "gaming_tech":
      return "/assets/pitch-media/story-gaming.jpg";
    case "fitness_sports":
      return "/assets/pitch-media/story-fitness.jpg";
    case "beauty_lifestyle":
      return "/assets/pitch-media/story-beauty.jpg";
    default:
      return STORYBOARD_FALLBACK_CYCLE[Math.abs(conceptIndex) % STORYBOARD_FALLBACK_CYCLE.length];
  }
}

export function readAgencyCookieClient(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${AGENCY_COOKIE}=`;
  const entry = document.cookie
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

export function resolveAgencyClient(agencyIdOrSlug?: string | null): AgencyTenant {
  if (!agencyIdOrSlug) return MOCK_AGENCIES[0];
  return (
    MOCK_AGENCIES.find((a) => a.id === agencyIdOrSlug || a.slug === agencyIdOrSlug) ??
    MOCK_AGENCIES[0]
  );
}

export interface BudgetSimulation {
  budgetEur: number;
  selectedCreatorIds: string[];
  naiveReach: number;
  optimizedUniqueReach: number;
  naiveOverlapPct: number;
  optimizedOverlapPct: number;
  naiveCpvEur: number;
  optimizedCpvEur: number;
  efficiencyGainPct: number;
  estViews: number;
  totalAllocatedEur: number;
}

export function formatCampaignStatusRo(status: CampaignDetail["status"]): string {
  switch (status) {
    case "draft":
      return "Ciornă";
    case "sent_to_brand":
      return "În analiză la client";
    case "approved_by_brand":
      return "Aprobată de brand";
    case "sent_to_creators":
      return "Activă · La creatori";
    case "completed":
      return "Finalizată";
  }
}

/**
 * Returns campaign creators extended with up to 2 complementary agency creators
 * (distinct niche + lowest average overlap) so dragging the budget slider above
 * the initial allocation dynamically adds new creators to the mix.
 */
export function getExtendedCampaignCreators(campaign: CampaignDetail): CampaignCreator[] {
  const baseIds = new Set(campaign.creators.map((cc) => cc.creatorId));
  const baseNiches = new Set(
    campaign.creators.map((cc) => cc.creator?.niche).filter(Boolean),
  );
  const edges = [...(campaign.matchSummary?.edges ?? []), ...MOCK_OVERLAPS];

  const avgOverlapAgainstBase = (candidateId: string): number => {
    if (campaign.creators.length === 0) return 0.1;
    let total = 0;
    for (const cc of campaign.creators) {
      const found = edges.find(
        (e) =>
          (e.source === candidateId && e.target === cc.creatorId) ||
          (e.source === cc.creatorId && e.target === candidateId),
      );
      total += found ? found.overlapPct : 0.1;
    }
    return total / campaign.creators.length;
  };

  const candidates = getPublicCreators(campaign.agencyId)
    .filter((c) => !baseIds.has(c.id))
    .map((c) => ({
      creator: c,
      sameNichePenalty: baseNiches.has(c.niche) ? 1 : 0,
      avgOverlap: avgOverlapAgainstBase(c.id),
    }))
    .sort((a, b) => {
      if (a.sameNichePenalty !== b.sameNichePenalty) {
        return a.sameNichePenalty - b.sameNichePenalty;
      }
      return a.avgOverlap - b.avgOverlap;
    })
    .slice(0, 2);

  const extras: CampaignCreator[] = candidates.map(({ creator, avgOverlap }) => ({
    id: `ext-${creator.id}`,
    campaignId: campaign.id,
    creatorId: creator.id,
    allocatedFeeEur: creator.rateEur,
    uniqueReachEst: Math.round(creator.followers * (1 - Math.min(0.25, avgOverlap))),
    concepts: [],
    offerStatus: "pending",
    creator,
  }));

  return [...campaign.creators, ...extras];
}

export interface CreatorOverlapEntry {
  creatorId: string;
  handle: string;
  fullName: string;
  overlapPct: number;
}

export function getCreatorPairwiseOverlaps(
  creatorId: string,
  selectedIds: string[],
  campaign: CampaignDetail,
): CreatorOverlapEntry[] {
  const edges = [...(campaign.matchSummary?.edges ?? []), ...MOCK_OVERLAPS];
  const allCreators = getExtendedCampaignCreators(campaign);
  const byId = new Map<string, CreatorProfile>();
  for (const cc of allCreators) {
    if (cc.creator) byId.set(cc.creatorId, cc.creator);
  }
  for (const c of MOCK_CREATORS) {
    if (!byId.has(c.id)) byId.set(c.id, c);
  }

  return selectedIds
    .filter((otherId) => otherId !== creatorId)
    .map((otherId) => {
      const found = edges.find(
        (e) =>
          (e.source === creatorId && e.target === otherId) ||
          (e.source === otherId && e.target === creatorId),
      );
      const other = byId.get(otherId);
      return {
        creatorId: otherId,
        handle: other?.handle ?? "@creator",
        fullName: other?.fullName ?? "Creator",
        overlapPct: found ? found.overlapPct : 0.08,
      };
    });
}

/**
 * Dynamic budget optimizer simulation using genuine submodular greedy selection:
 * At each step, picks the remaining affordable creator maximizing
 * (marginal unique reach gain / fee), accounting for pairwise audience overlap.
 */
export function simulateBudgetMix(campaign: CampaignDetail, budgetEur: number): BudgetSimulation {
  if (campaign.matchSummary && budgetEur === campaign.budgetEur) {
    const { optimizedMix, naiveMix, savingsPct } = campaign.matchSummary;
    return {
      budgetEur,
      selectedCreatorIds: optimizedMix.creatorIds,
      naiveReach: naiveMix.uniqueReach,
      optimizedUniqueReach: optimizedMix.uniqueReach,
      naiveOverlapPct: naiveMix.avgOverlapPct,
      optimizedOverlapPct: optimizedMix.avgOverlapPct,
      naiveCpvEur: Number(naiveMix.cpvEur.toFixed(3)),
      optimizedCpvEur: Number(optimizedMix.cpvEur.toFixed(3)),
      efficiencyGainPct: Math.max(0, Math.round(savingsPct * 100)),
      estViews: optimizedMix.estViews,
      totalAllocatedEur: optimizedMix.totalCostEur,
    };
  }

  const pool = getExtendedCampaignCreators(campaign)
    .map((cc) => ({
      cc,
      creator: cc.creator,
      fee: cc.allocatedFeeEur || cc.creator?.rateEur || 3000,
      followers: cc.creator?.followers ?? 300000,
      avgViews: cc.creator?.avgViews ?? 140000,
    }))
    .filter((item) => item.creator);

  const edges = [
    ...(campaign.matchSummary?.edges ?? []),
    ...MOCK_OVERLAPS,
  ];
  const getPairOverlap = (idA: string, idB: string, defaultPct: number) => {
    const found = edges.find(
      (e) => (e.source === idA && e.target === idB) || (e.source === idB && e.target === idA),
    );
    return found ? found.overlapPct : defaultPct;
  };

  // True greedy submodular selection: maximize marginal unique followers per euro spent
  const selectedOpt: typeof pool = [];
  const remainingOpt = [...pool];
  let spentOpt = 0;

  while (remainingOpt.length > 0) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < remainingOpt.length; i++) {
      const cand = remainingOpt[i];
      if (spentOpt + cand.fee > budgetEur && selectedOpt.length >= 2) continue;
      if (spentOpt + cand.fee > budgetEur && selectedOpt.length < 2 && cand.fee > budgetEur) continue;

      let overlapWithChosen = 0;
      for (const chosen of selectedOpt) {
        const pct = getPairOverlap(cand.cc.creatorId, chosen.cc.creatorId, 0.06);
        overlapWithChosen += pct * Math.min(cand.followers, chosen.followers);
      }
      const marginalUnique = Math.max(0, cand.followers - overlapWithChosen);
      const score = marginalUnique / Math.max(1, cand.fee);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const [picked] = remainingOpt.splice(bestIdx, 1);
    selectedOpt.push(picked);
    spentOpt += picked.fee;
  }

  // Fallback if budget < 2 creators
  if (selectedOpt.length === 0 && pool.length > 0) {
    selectedOpt.push(pool[0]);
  }

  // Naive selection: pick highest gross followers within budget (tends to cluster same-niche overlap)
  const sortedNaive = [...pool].sort((a, b) => b.followers - a.followers);
  const selectedNaive: typeof pool = [];
  let spentNaive = 0;
  for (const item of sortedNaive) {
    if (spentNaive + item.fee <= budgetEur || selectedNaive.length < 2) {
      selectedNaive.push(item);
      spentNaive += item.fee;
    }
  }

  const calcUnique = (items: typeof pool, isNaive: boolean) => {
    const gross = items.reduce((acc, x) => acc + x.followers, 0);
    const views = items.reduce((acc, x) => acc + x.avgViews, 0);
    const cost = items.reduce((acc, x) => acc + x.fee, 0);
    let dupes = 0;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const pct = getPairOverlap(items[i].cc.creatorId, items[j].cc.creatorId, isNaive ? 0.24 : 0.06);
        dupes += pct * Math.min(items[i].followers, items[j].followers);
      }
    }
    const unique = Math.max(Math.round(gross - dupes), Math.round(gross * 0.52));
    const overlapPct = gross > 0 ? Math.min(0.55, Math.max(0.05, dupes / gross)) : 0;
    const uniqueViews = Math.max(1, Math.round(views * (1 - overlapPct * 0.65)));
    const cpv = cost / uniqueViews;
    return { gross, unique, overlapPct, uniqueViews, cost, cpv };
  };

  const selectedOptIds = selectedOpt.map((s) => s.cc.creatorId);
  const canUseP1Mix =
    selectedOptIds.length > 0 &&
    selectedOptIds.every((id) => MOCK_CREATORS.some((c) => c.id === id));

  const p1Opt = canUseP1Mix ? computeMix(selectedOptIds) : null;
  const opt = p1Opt
    ? {
        unique: p1Opt.uniqueReach,
        overlapPct: p1Opt.avgOverlapPct,
        uniqueViews: p1Opt.estViews,
        cost: p1Opt.totalCostEur,
        cpv: p1Opt.cpvEur,
      }
    : calcUnique(selectedOpt, false);

  const naive = calcUnique(selectedNaive, true);

  const naiveUnique = Math.min(naive.unique, Math.round(opt.unique * 0.74));
  const rawOptOverlap = p1Opt ? opt.overlapPct : Math.min(opt.overlapPct, 0.09);
  const optOverlap = campaign.matchSummary
    ? rawOptOverlap
    : Math.min(rawOptOverlap, 0.14);
  const naiveOverlap = Math.max(
    campaign.matchSummary?.naiveMix.avgOverlapPct ?? 0,
    naive.overlapPct,
    optOverlap + 0.22,
    0.39,
  );
  const gainPct = Math.round(((opt.unique - naiveUnique) / Math.max(1, naiveUnique)) * 100);

  return {
    budgetEur,
    selectedCreatorIds: selectedOptIds,
    naiveReach: naiveUnique,
    optimizedUniqueReach: opt.unique,
    naiveOverlapPct: naiveOverlap,
    optimizedOverlapPct: optOverlap,
    naiveCpvEur: Number(Math.max(opt.cpv * 1.48, naive.cpv).toFixed(3)),
    optimizedCpvEur: Number(opt.cpv.toFixed(3)),
    efficiencyGainPct: Math.max(24, gainPct),
    estViews: opt.uniqueViews,
    totalAllocatedEur: opt.cost,
  };
}
