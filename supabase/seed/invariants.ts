/**
 * Seed invariants (owner: P1) — pure checks, no network / DB. `npm run db:seed:dry` prints
 * the full report and exits 1 on any failed `must`; the real seed refuses to write unless
 * every `must` passes, then re-runs `checkDemoStory` on the rows it reads back from the DB.
 *
 *  must  = hard invariant (demo story, DB constraints, mock === seed)
 *  note  = soft expectation (printed, never fatal)
 */
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  AgencyTenantSchema,
  CampaignCreatorSchema,
  CampaignSchema,
  CreatorProfileSchema,
  DeliverableItemSchema,
  NICHES,
} from "@/types/schema";
import type {
  AgencyTenant,
  Campaign,
  CampaignCreator,
  CreatorProfile,
  DeliverableItem,
  MixMetrics,
  Niche,
} from "@/types/schema";
import {
  toAgencyTenant,
  toCampaign,
  toCampaignCreator,
  toCreatorProfile,
  toDeliverableItem,
  toGraphEdge,
  type AgencyRow,
  type CampaignCreatorRow,
  type CampaignRow,
  type CreatorRow,
  type DeliverableRow,
} from "@/lib/supabase/mappers";
import { MOCK_CREATORS, MOCK_OVERLAPS } from "@/lib/mock-data";
import { AGENCY_IDS, DEMO_CAMPAIGN_IDS, DEMO_MIXES, creatorId } from "./data";
import { publicVideoDurationSec } from "./mp4";
import { overlapRange, type GeneratedOverlap } from "./overlaps";
import { computeMix, overlapLookup, pairKey, pickBestAny, pickNaive, pickOnePerNiche, type SeedOverlap } from "./reach";
import {
  toAgencyRow,
  toCampaignCreatorRow,
  toCampaignRow,
  toCreatorRow,
  toDeliverableRow,
  toOverlapRow,
} from "./rows";

export type SeedData = {
  agencies: AgencyTenant[];
  creators: CreatorProfile[];
  overlaps: GeneratedOverlap[];
  campaigns: Campaign[];
  campaignCreators: Omit<CampaignCreator, "creator">[];
  deliverables: DeliverableItem[];
};

/* ================================================================== */
/* Report                                                             */
/* ================================================================== */
export class Report {
  readonly lines: string[] = [];
  readonly failures: string[] = [];
  readonly notes: string[] = [];
  passed = 0;

  section(title: string) {
    this.lines.push("", `== ${title} ==`);
  }
  info(line = "") {
    this.lines.push(line);
  }
  /** Hard invariant — a failure makes the dry run exit 1 and blocks the real seed. */
  must(ok: boolean, label: string, detail = "") {
    const text = detail ? `${label} — ${detail}` : label;
    if (ok) this.passed++;
    else this.failures.push(text);
    this.lines.push(`  [${ok ? "ok" : "FAIL"}] ${text}`);
    return ok;
  }
  /** Soft expectation — printed, never fatal. */
  note(ok: boolean, label: string, detail = "") {
    const text = detail ? `${label} — ${detail}` : label;
    if (!ok) this.notes.push(text);
    this.lines.push(`  [${ok ? "ok" : "note"}] ${text}`);
    return ok;
  }
  get ok() {
    return this.failures.length === 0;
  }
  print(log: (line: string) => void = console.log) {
    for (const line of this.lines) log(line);
  }
}

/* ================================================================== */
/* Small helpers                                                      */
/* ================================================================== */
const VOLTZ_BUDGET_EUR = 15_000;
const BRIEF_NICHES: readonly Niche[] = ["music", "gaming_tech", "fitness_sports", "food_street"];
const NAIVE_NICHES: readonly Niche[] = ["music", "comedy"];

const int = (n: number) => Math.round(n).toLocaleString("en-US").replace(/,/g, " ");
const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;
const shortId = (id: string) => id.slice(-2);
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));
const hasMaxDecimals = (x: number, digits: number) => Math.abs(x * 10 ** digits - Math.round(x * 10 ** digits)) < 1e-6;
const within = (x: number, min: number, max: number) => x >= min - 1e-9 && x <= max + 1e-9;
/** JSON round-trip: drops `undefined` keys so entities compare by content. */
const plain = <T>(value: T): unknown => JSON.parse(JSON.stringify(value));
const sameContent = (a: unknown, b: unknown) => isDeepStrictEqual(plain(a), plain(b));
const pad = (s: string, n: number) => (s.length >= n ? s : s + " ".repeat(n - s.length));
const padLeft = (s: string, n: number) => (s.length >= n ? s : " ".repeat(n - s.length) + s);

function zodIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 4)
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
}

function mustParse(report: Report, label: string, schema: z.ZodType, value: unknown) {
  const res = schema.safeParse(value);
  report.must(res.success, label, res.success ? "" : zodIssues(res.error));
}

const sentenceCount = (text: string) => (text.match(/[.!?](?=\s|$)/g) ?? []).length;

/* ================================================================== */
/* 1. Schema                                                          */
/* ================================================================== */
const SeedOverlapSchema = z.object({
  agencyId: z.string().uuid(),
  a: z.string().uuid(),
  b: z.string().uuid(),
  overlapPct: z.number().min(0).max(1),
});

function checkSchemas(r: Report, d: SeedData) {
  r.section("Schema (Zod, src/types/schema.ts)");
  mustParse(r, `${d.agencies.length} agencies parse as AgencyTenantSchema`, z.array(AgencyTenantSchema), d.agencies);
  mustParse(r, `${d.creators.length} creators parse as CreatorProfileSchema`, z.array(CreatorProfileSchema), d.creators);
  mustParse(r, `${d.overlaps.length} overlaps parse (uuid a/b, 0..1)`, z.array(SeedOverlapSchema), d.overlaps);
  mustParse(r, `${d.campaigns.length} campaigns parse as CampaignSchema`, z.array(CampaignSchema), d.campaigns);
  mustParse(
    r,
    `${d.campaignCreators.length} campaign_creators parse as CampaignCreatorSchema`,
    z.array(CampaignCreatorSchema),
    d.campaignCreators,
  );
  mustParse(
    r,
    `${d.deliverables.length} deliverables parse as DeliverableItemSchema`,
    z.array(DeliverableItemSchema),
    d.deliverables,
  );
}

/* ================================================================== */
/* 2. Roster                                                          */
/* ================================================================== */
function checkRoster(r: Report, d: SeedData) {
  r.section("Roster");
  const wave = d.agencies.find((a) => a.id === AGENCY_IDS.wave);
  const nova = d.agencies.find((a) => a.id === AGENCY_IDS.nova);
  r.must(
    d.agencies.length === 2 &&
      wave?.slug === "wave-talent-lab" &&
      wave.name === "Wave Talent Lab" &&
      wave.primaryColor === "#2563EB" &&
      nova?.slug === "nova-records" &&
      nova.name === "Nova Records" &&
      nova.primaryColor === "#E11D48",
    "2 agencies with the fixed ids / slugs / colors (Wave #2563EB, Nova #E11D48)",
  );

  const expectedIds = Array.from({ length: 40 }, (_, i) => creatorId(i + 1));
  r.must(
    isDeepStrictEqual(
      d.creators.map((c) => c.id),
      expectedIds,
    ),
    "40 creators with ids c0000000-0000-4000-8000-000000000001 … 040, in order",
    `found ${d.creators.length}`,
  );
  const seededById = new Map(d.creators.map((c) => [c.id, c]));
  r.must(
    sameContent(
      MOCK_CREATORS.map((c) => seededById.get(c.id)),
      MOCK_CREATORS,
    ),
    `all ${MOCK_CREATORS.length} mock-data MOCK_CREATORS are seeded identically (c…01–12, 15–17)`,
  );

  const agencyIds = new Set(d.agencies.map((a) => a.id));
  r.must(
    d.creators.every((c) => agencyIds.has(c.agencyId)),
    "every creator belongs to a seeded agency",
  );

  const handles = d.creators.map((c) => c.handle.toLowerCase());
  const dupHandles = handles.filter((h, i) => handles.indexOf(h) !== i);
  r.must(
    dupHandles.length === 0 && d.creators.every((c) => /^@[a-z0-9._]+$/.test(c.handle)),
    "handles are unique and look like @lower.case (DB: unique (agency_id, handle))",
    dupHandles.join(", "),
  );
  const names = d.creators.map((c) => c.fullName);
  r.must(new Set(names).size === names.length, "full names are unique");

  // Mirrors the CHECK constraints / column types of supabase/migrations/20261212100000_init.sql.
  const bad: string[] = [];
  for (const c of d.creators) {
    const problems: string[] = [];
    if (!Number.isInteger(c.followers) || c.followers <= 0) problems.push("followers");
    if (!Number.isInteger(c.avgViews) || c.avgViews <= 0 || c.avgViews >= c.followers) problems.push("avgViews");
    if (!(c.engagementRate > 0 && c.engagementRate < 1) || !hasMaxDecimals(c.engagementRate, 4)) problems.push("engagementRate");
    if (!(c.rateEur > 0) || !hasMaxDecimals(c.rateEur, 2)) problems.push("rateEur");
    if (!Number.isInteger(c.brandSafetyScore) || !within(c.brandSafetyScore, 0, 100)) problems.push("brandSafetyScore");
    if (
      c.audienceClusters.length < 2 ||
      c.audienceClusters.length > 4 ||
      new Set(c.audienceClusters).size !== c.audienceClusters.length ||
      !c.audienceClusters.every((x) => /^[a-z0-9]+(_[a-z0-9]+)*$/.test(x))
    ) {
      problems.push("audienceClusters");
    }
    const bio = c.bioSummary ?? "";
    if (bio.length < 40 || bio.length > 240 || sentenceCount(bio) < 1 || sentenceCount(bio) > 2) problems.push("bioSummary");
    if (!c.tone.trim()) problems.push("tone");
    if (problems.length) bad.push(`${c.handle}: ${problems.join("/")}`);
  }
  r.must(
    bad.length === 0,
    "stats fit the DB (int followers/views/safety 0..100, engagement 0..1 ≤4 dp, rate ≤2 dp), 2–4 clusters, 1–2 sentence bio",
    bad.slice(0, 5).join("; "),
  );

  const waveCount = d.creators.filter((c) => c.agencyId === AGENCY_IDS.wave).length;
  const novaCount = d.creators.filter((c) => c.agencyId === AGENCY_IDS.nova).length;
  r.must(
    within(waveCount, 24, 28) && within(novaCount, 12, 16) && waveCount + novaCount === d.creators.length,
    "agency split ≈ 26 Wave / 14 Nova",
    `${waveCount} Wave / ${novaCount} Nova`,
  );
  const perNiche = NICHES.map((n) => d.creators.filter((c) => c.niche === n).length);
  r.must(
    perNiche.every((n) => n >= 6 && n <= 7),
    "6–7 creators per niche",
    NICHES.map((n, i) => `${n} ${perNiche[i]}`).join(", "),
  );

  r.info("");
  r.info(`  ${pad("niche", 18)}${padLeft("Wave", 6)}${padLeft("Nova", 6)}${padLeft("total", 7)}   followers (min – max)`);
  for (const niche of NICHES) {
    const all = d.creators.filter((c) => c.niche === niche);
    const w = all.filter((c) => c.agencyId === AGENCY_IDS.wave).length;
    const followers = all.map((c) => c.followers);
    r.info(
      `  ${pad(niche, 18)}${padLeft(String(w), 6)}${padLeft(String(all.length - w), 6)}${padLeft(String(all.length), 7)}   ${int(Math.min(...followers))} – ${int(Math.max(...followers))}`,
    );
  }
  r.info(`  ${pad("total", 18)}${padLeft(String(waveCount), 6)}${padLeft(String(novaCount), 6)}${padLeft(String(d.creators.length), 7)}`);
}

/* ================================================================== */
/* 3. Overlaps                                                        */
/* ================================================================== */
function checkOverlaps(r: Report, d: SeedData) {
  r.section("Overlap matrix (same agency only, a < b)");
  const byId = new Map(d.creators.map((c) => [c.id, c]));
  const expectedPairs = Object.values(AGENCY_IDS).reduce((sum, agencyId) => {
    const n = d.creators.filter((c) => c.agencyId === agencyId).length;
    return sum + (n * (n - 1)) / 2;
  }, 0);
  const keys = d.overlaps.map((o) => pairKey(o.a, o.b));
  r.must(
    d.overlaps.length === expectedPairs && new Set(keys).size === keys.length,
    "exactly one row per same-agency creator pair",
    `${d.overlaps.length} rows, ${expectedPairs} expected`,
  );
  r.must(
    d.overlaps.every((o) => {
      const a = byId.get(o.a);
      const b = byId.get(o.b);
      return a && b && o.a < o.b && a.agencyId === b.agencyId && a.agencyId === o.agencyId;
    }),
    "every row: known creators, creator_a_id < creator_b_id, both in the row's agency",
  );
  r.must(
    d.overlaps.every((o) => within(o.overlapPct, 0, 1) && hasMaxDecimals(o.overlapPct, 4)),
    "overlap_pct within 0..1 with ≤ 4 decimals (numeric(5,4))",
  );

  const overlapOf = overlapLookup(d.overlaps);
  const sameAgencyMockEdges = MOCK_OVERLAPS.filter((e) => byId.get(e.source)?.agencyId === byId.get(e.target)?.agencyId);
  const mockMismatches = sameAgencyMockEdges.filter((e) => overlapOf(e.source, e.target) !== e.overlapPct);
  const mockRows = d.overlaps.filter((o) => o.source === "mock");
  r.must(
    mockMismatches.length === 0 && mockRows.length === sameAgencyMockEdges.length,
    `all ${sameAgencyMockEdges.length} MOCK_OVERLAPS edges are kept verbatim (authoritative for the mock creators)`,
    mockMismatches.map((e) => e.id).join(", "),
  );
  r.note(
    sameAgencyMockEdges.length === MOCK_OVERLAPS.length,
    "MOCK_OVERLAPS has no cross-agency edges",
    `${MOCK_OVERLAPS.length - sameAgencyMockEdges.length} skipped`,
  );

  r.info("");
  r.info(
    `  ${pad("niche pair", 36)}${pad("range", 13)}${padLeft("prng n", 7)}  ${pad("min – max", 15)}${padLeft("mock n", 7)}  mock min – max (exempt)`,
  );
  const outOfRange: string[] = [];
  for (let i = 0; i < NICHES.length; i++) {
    for (let j = i; j < NICHES.length; j++) {
      const x = NICHES[i];
      const y = NICHES[j];
      const [min, max] = overlapRange(x, y);
      const rows = d.overlaps.filter((o) => {
        const na = byId.get(o.a)?.niche;
        const nb = byId.get(o.b)?.niche;
        return (na === x && nb === y) || (na === y && nb === x);
      });
      const prng = rows.filter((o) => o.source === "prng").map((o) => o.overlapPct);
      const mock = rows.filter((o) => o.source === "mock").map((o) => o.overlapPct);
      const ok = prng.every((v) => within(v, min, max));
      if (!ok) outOfRange.push(`${x}↔${y}`);
      const span = (values: number[]) =>
        values.length ? `${Math.min(...values).toFixed(3)} – ${Math.max(...values).toFixed(3)}` : "—";
      r.info(
        `  ${pad(`${x} ↔ ${y}`, 36)}${pad(`${min.toFixed(2)} – ${max.toFixed(2)}`, 13)}${padLeft(String(prng.length), 7)}  ${pad(span(prng), 15)}${padLeft(String(mock.length), 7)}  ${span(mock)}${ok ? "" : "   <-- OUT OF RANGE"}`,
      );
    }
  }
  r.must(
    outOfRange.length === 0,
    `all ${d.overlaps.length - mockRows.length} PRNG overlaps sit inside their niche-pair range`,
    outOfRange.join(", "),
  );
}

/* ================================================================== */
/* 4. Campaigns                                                       */
/* ================================================================== */
function checkCampaigns(r: Report, d: SeedData) {
  r.section("Demo campaigns");
  const creatorsById = new Map(d.creators.map((c) => [c.id, c]));
  const campaignsById = new Map(d.campaigns.map((c) => [c.id, c]));
  const overlapOf = overlapLookup(d.overlaps);
  const voltz = campaignsById.get(DEMO_CAMPAIGN_IDS.voltz);
  const lumina = campaignsById.get(DEMO_CAMPAIGN_IDS.lumina);
  const trotix = campaignsById.get(DEMO_CAMPAIGN_IDS.trotix);

  r.must(
    d.campaigns.length === 3 &&
      voltz?.agencyId === AGENCY_IDS.wave &&
      voltz.pitchSlug === "voltz-genz-energy" &&
      voltz.budgetEur === VOLTZ_BUDGET_EUR &&
      voltz.status === "sent_to_creators",
    "VOLTZ Energy: Wave, /pitch/voltz-genz-energy, 15 000 €, sent_to_creators",
  );
  r.must(
    lumina?.pitchSlug === "lumina-skin-glow" && lumina.budgetEur === 9_000 && lumina.status === "sent_to_creators",
    "Lumina Skin: /pitch/lumina-skin-glow, 9 000 €, sent_to_creators",
  );
  r.must(
    trotix?.agencyId === AGENCY_IDS.nova &&
      trotix.pitchSlug === "trotix-campus-ride" &&
      trotix.budgetEur === 10_000 &&
      trotix.status === "sent_to_brand" &&
      trotix.matchSummary != null,
    "Trotix: Nova, /pitch/trotix-campus-ride, 10 000 €, sent_to_brand, carries match_summary_json",
  );
  if (trotix?.matchSummary) {
    const resolveT = (ids: readonly string[]) => ids.map((id) => creatorsById.get(id)).filter((c): c is CreatorProfile => !!c);
    const tNaive = computeMix(resolveT(trotix.matchSummary.naiveMix.creatorIds), overlapOf);
    const tOpt = computeMix(resolveT(trotix.matchSummary.optimizedMix.creatorIds), overlapOf);
    const tGain = tNaive.uniqueReach > 0 ? tOpt.uniqueReach / tNaive.uniqueReach - 1 : 0;
    r.must(
      tGain >= 0.2 && tOpt.avgOverlapPct < tNaive.avgOverlapPct,
      "Trotix: optimized mix gains ≥ +20% unique reach over the naive mix (seed overlaps)",
      `${int(tNaive.uniqueReach)} → ${int(tOpt.uniqueReach)}, +${pct(tGain)}; overlap ${pct(tNaive.avgOverlapPct)} → ${pct(tOpt.avgOverlapPct)}`,
    );
  }
  r.must(
    d.campaigns.every((c) => c.brief !== null && c.risk !== null && c.brief.budgetEur === c.budgetEur) &&
      voltz?.matchSummary != null,
    "every campaign carries brief_json + risk_json (brief budget = campaign budget); VOLTZ carries match_summary_json",
  );
  const slugs = d.campaigns.map((c) => c.pitchSlug);
  r.must(
    new Set(slugs).size === slugs.length && d.campaigns.every((c) => d.agencies.some((a) => a.id === c.agencyId)),
    "pitch_slug unique, campaign agencies exist",
  );

  const pairs = d.campaignCreators.map((cc) => `${cc.campaignId}|${cc.creatorId}`);
  r.must(
    new Set(pairs).size === pairs.length &&
      new Set(d.campaignCreators.map((cc) => cc.id)).size === d.campaignCreators.length &&
      d.campaignCreators.every((cc) => {
        const campaign = campaignsById.get(cc.campaignId);
        const creator = creatorsById.get(cc.creatorId);
        return campaign && creator && creator.agencyId === campaign.agencyId;
      }),
    `${d.campaignCreators.length} campaign_creators: unique (campaign_id, creator_id), creator in the campaign's agency`,
  );
  r.must(
    new Set(d.deliverables.map((x) => x.id)).size === d.deliverables.length &&
      d.deliverables.every(
        (x) =>
          campaignsById.has(x.campaignId) &&
          x.videoUrl.length > 0 &&
          d.campaignCreators.some((cc) => cc.campaignId === x.campaignId && cc.creatorId === x.creatorId),
      ),
    `${d.deliverables.length} deliverables: campaign exists, creator is on the campaign, video_url set`,
  );
  const durations = d.deliverables.map((x) => ({ x, real: publicVideoDurationSec(x.videoUrl) }));
  r.must(
    durations.every(({ x, real }) => real !== null && x.durationSec !== undefined && Math.abs(x.durationSec - real) < 0.5),
    "every seeded deliverable's duration_sec = the real MP4 duration (public/, mvhd)",
    durations.map(({ x, real }) => `${x.id.slice(-2)} ${x.durationSec ?? "∅"}s vs file ${real === null ? "missing" : real.toFixed(2) + "s"}`).join(" · "),
  );
  r.must(
    d.deliverables.every((x) => !x.audit || x.audit.markers.every((m) => m.timestampSec >= 0 && m.timestampSec < (x.durationSec ?? 0) - 1)),
    "every audit marker sits in [0, duration − 1s)",
    d.deliverables.map((x) => `${x.id.slice(-2)} max ${x.audit ? Math.max(...x.audit.markers.map((m) => m.timestampSec)) : "–"}s`).join(" · "),
  );
  r.must(
    d.deliverables.every((x) => x.status !== "uploaded" && x.audit !== undefined),
    "no seeded deliverable is stuck before its AI check (none `uploaded`, every one has an audit)",
    d.deliverables.map((x) => `${x.id.slice(-2)} ${x.status}${x.audit ? "/" + x.audit.overallStatus : ""}`).join(" · "),
  );
  r.must(
    d.campaignCreators.every((cc) => cc.concepts.every((k) => k.creatorId === cc.creatorId)),
    "every stored concept belongs to its campaign creator",
  );

  // match_summary_json must agree with the creators / creator_overlaps tables it was derived from.
  for (const campaign of d.campaigns) {
    const summary = campaign.matchSummary;
    if (!summary) continue;
    const resolve = (ids: readonly string[]) => ids.map((id) => creatorsById.get(id)).filter((c): c is CreatorProfile => !!c);
    const naive = computeMix(resolve(summary.naiveMix.creatorIds), overlapOf);
    const optimized = computeMix(resolve(summary.optimizedMix.creatorIds), overlapOf);
    const savings = naive.uniqueReach > 0 ? Math.round((optimized.uniqueReach / naive.uniqueReach - 1) * 1e4) / 1e4 : 0;
    const nodesOk = summary.nodes.every((n) => {
      const c = creatorsById.get(n.id);
      return (
        c &&
        c.agencyId === campaign.agencyId &&
        c.handle === n.label &&
        c.niche === n.niche &&
        c.followers === n.followers &&
        c.rateEur === n.rateEur &&
        n.selectedNaive === summary.naiveMix.creatorIds.includes(n.id) &&
        n.selectedOptimized === summary.optimizedMix.creatorIds.includes(n.id)
      );
    });
    const edgesOk = summary.edges.every((e) => overlapOf(e.source, e.target) === e.overlapPct);
    r.must(
      isDeepStrictEqual(naive, summary.naiveMix) &&
        isDeepStrictEqual(optimized, summary.optimizedMix) &&
        savings === summary.savingsPct &&
        nodesOk &&
        edgesOk,
      `${campaign.brandName}: match_summary_json recomputes exactly from seed creators + overlaps`,
      `naive ${pct(naive.avgOverlapPct)} → optimized ${pct(optimized.avgOverlapPct)}, ${savings >= 0 ? "+" : ""}${pct(savings)} unique reach`,
    );
    r.must(
      naive.totalCostEur <= campaign.budgetEur && optimized.totalCostEur <= campaign.budgetEur,
      `${campaign.brandName}: both mixes fit the ${int(campaign.budgetEur)} € budget`,
      `naive ${int(naive.totalCostEur)} €, optimized ${int(optimized.totalCostEur)} €`,
    );
    const onCampaign = d.campaignCreators.filter((cc) => cc.campaignId === campaign.id);
    r.must(
      sameSet(
        onCampaign.map((cc) => cc.creatorId),
        summary.optimizedMix.creatorIds,
      ),
      `${campaign.brandName}: campaign_creators = the optimized mix`,
    );
    const estSum = onCampaign.reduce((s, cc) => s + cc.uniqueReachEst, 0);
    r.note(
      Math.abs(estSum - optimized.uniqueReach) <= onCampaign.length,
      `${campaign.brandName}: Σ unique_reach_est = optimized unique reach`,
      `${int(estSum)} vs ${int(optimized.uniqueReach)}`,
    );
  }
}

/* ================================================================== */
/* 5. Row round-trip                                                  */
/* ================================================================== */
function checkRoundTrip(r: Report, d: SeedData) {
  r.section("Row round-trip (seed row → src/lib/supabase/mappers.ts → entity)");
  const now = "2026-12-12T00:00:00.000Z";
  r.must(
    d.agencies.every((a) => sameContent(toAgencyTenant({ ...toAgencyRow(a), created_at: now } satisfies AgencyRow), a)),
    "agencies",
  );
  r.must(
    d.creators.every((c) => sameContent(toCreatorProfile({ ...toCreatorRow(c), created_at: now } satisfies CreatorRow), c)),
    "creators",
  );
  r.must(
    d.overlaps.every((o) => {
      const edge = toGraphEdge(toOverlapRow(o));
      return edge.source === o.a && edge.target === o.b && edge.overlapPct === o.overlapPct;
    }),
    "creator_overlaps",
  );
  r.must(
    d.campaigns.every((c) => sameContent(toCampaign({ ...toCampaignRow(c), updated_at: now } satisfies CampaignRow), c)),
    "campaigns (brief_json / risk_json / match_summary_json survive the Zod parse)",
  );
  r.must(
    d.campaignCreators.every((cc) =>
      sameContent(toCampaignCreator({ ...toCampaignCreatorRow(cc), created_at: now } satisfies CampaignCreatorRow), cc),
    ),
    "campaign_creators (concepts_json keeps the EU AI Act label)",
  );
  r.must(
    d.deliverables.every((x) =>
      sameContent(toDeliverableItem({ ...toDeliverableRow(x, now), updated_at: now } satisfies DeliverableRow), x),
    ),
    "deliverables (audit_json)",
  );
}

/* ================================================================== */
/* 6. Demo story — also re-run on rows read back from the live DB       */
/* ================================================================== */
function mixLine(label: string, mix: readonly CreatorProfile[], m: MixMetrics) {
  const who = mix.map((c) => `${c.handle}(${shortId(c.id)})`).join(" ");
  return `  ${pad(label, 11)}${pad(who, 78)}${padLeft(int(m.totalCostEur), 8)}${padLeft(int(m.totalReach), 11)}${padLeft(int(m.uniqueReach), 11)}${padLeft(pct(m.avgOverlapPct, 2), 9)}${padLeft(int(m.estViews), 10)}${padLeft(m.cpvEur.toFixed(4), 9)}`;
}
const MIX_HEADER = `  ${pad("mix", 11)}${pad("creators (handle, id …NN)", 78)}${padLeft("cost €", 8)}${padLeft("reach", 11)}${padLeft("unique", 11)}${padLeft("overlap", 9)}${padLeft("est.views", 10)}${padLeft("CPV €", 9)}`;

export type DemoStoryOptions = {
  /** Ids of the mock ("headline") creators: optimizers must never prefer anyone else. */
  mockIds?: ReadonlySet<string>;
};

/**
 * VOLTZ Energy @ 15 000 € within Wave Talent Lab. Works on any creators / overlaps arrays, so the
 * real seed can prove the same numbers from the rows it reads back from Supabase.
 */
export function checkDemoStory(
  r: Report,
  creators: readonly CreatorProfile[],
  overlaps: readonly Pick<SeedOverlap, "a" | "b" | "overlapPct">[],
  options: DemoStoryOptions = {},
) {
  r.section(`Demo story — VOLTZ Energy @ ${int(VOLTZ_BUDGET_EUR)} € within Wave Talent Lab`);
  const mockIds = options.mockIds ?? new Set(MOCK_CREATORS.map((c) => c.id));
  const overlapOf = overlapLookup(overlaps);
  const byId = new Map(creators.map((c) => [c.id, c]));
  const wave = creators.filter((c) => c.agencyId === AGENCY_IDS.wave);
  const resolve = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((c): c is CreatorProfile => !!c);

  const naive = pickNaive(wave, NAIVE_NICHES, 4);
  const optimized = resolve(DEMO_MIXES.voltz.optimized);
  const naiveMix = computeMix(naive, overlapOf);
  const optimizedMix = computeMix(optimized, overlapOf);
  const gain = naiveMix.uniqueReach > 0 ? optimizedMix.uniqueReach / naiveMix.uniqueReach - 1 : 0;

  r.info(MIX_HEADER);
  r.info(mixLine("naive", naive, naiveMix));
  r.info(mixLine("optimized", optimized, optimizedMix));
  r.info(`  unique reach gain: ${gain >= 0 ? "+" : ""}${pct(gain, 2)}   (${int(naiveMix.uniqueReach)} → ${int(optimizedMix.uniqueReach)})`);
  r.info(`  naive ids:     ${naive.map((c) => `${c.id} ${c.handle}`).join(" | ")}`);
  r.info(`  optimized ids: ${optimized.map((c) => `${c.id} ${c.handle}`).join(" | ")}`);
  r.info("");

  r.must(
    sameSet(
      naive.map((c) => c.id),
      DEMO_MIXES.voltz.naive,
    ),
    "naive rule (top-4 Wave music + comedy by followers) = mock VOLTZ_NAIVE_IDS",
    naive.map((c) => `${c.handle} ${int(c.followers)}`).join(", "),
  );
  r.must(within(naiveMix.avgOverlapPct, 0.4, 0.45), "naive average overlap within 0.40 – 0.45", pct(naiveMix.avgOverlapPct, 2));
  r.must(
    optimized.length === 4 &&
      optimized.every((c) => c.agencyId === AGENCY_IDS.wave) &&
      sameSet(
        optimized.map((c) => c.niche),
        BRIEF_NICHES,
      ),
    "optimized mix (mock VOLTZ_OPTIMIZED_IDS) = one Wave creator each of music, gaming_tech, fitness_sports, food_street",
  );
  r.must(
    within(optimizedMix.avgOverlapPct, 0.06, 0.1),
    "optimized average overlap within 0.06 – 0.10",
    pct(optimizedMix.avgOverlapPct, 2),
  );
  r.must(
    naiveMix.totalCostEur <= VOLTZ_BUDGET_EUR && optimizedMix.totalCostEur <= VOLTZ_BUDGET_EUR,
    `both mixes ≤ ${int(VOLTZ_BUDGET_EUR)} €`,
    `naive ${int(naiveMix.totalCostEur)} €, optimized ${int(optimizedMix.totalCostEur)} €`,
  );
  r.must(gain >= 0.3, "unique reach gain ≥ +30%", `+${pct(gain, 2)}`);

  // Tuning rule for the extra Wave creators: smaller AND pricier (per follower and per view)
  // than every mock creator of the same niche, so a mock creator always dominates them.
  const isMock = (c: CreatorProfile) => mockIds.has(c.id);
  const notDominated = wave
    .filter((c) => !isMock(c))
    .filter((extra) => {
      const heads = wave.filter((c) => isMock(c) && c.niche === extra.niche);
      return !heads.every(
        (head) =>
          extra.followers < head.followers &&
          extra.rateEur / extra.followers > head.rateEur / head.followers &&
          extra.rateEur / extra.avgViews > head.rateEur / head.avgViews,
      );
    });
  r.must(
    notDominated.length === 0,
    "every extra Wave creator is smaller and pricier per follower / per view than the mock creators of its niche",
    notDominated.map((c) => c.handle).join(", "),
  );

  // The 28 extra creators must never change what a reach-maximising optimizer returns:
  // whatever candidate pool / fee cap P3 uses, the optimum stays inside the mock creators.
  const handles = (mix: readonly CreatorProfile[] | null) => (mix ? mix.map((c) => `${c.handle}(${shortId(c.id)})`).join(" ") : "—");
  const equalMix = (a: readonly CreatorProfile[] | null, b: readonly CreatorProfile[] | null) =>
    (a === null && b === null) ||
    (a !== null &&
      b !== null &&
      sameSet(
        a.map((c) => c.id),
        b.map((c) => c.id),
      ));
  const feeCap = VOLTZ_BUDGET_EUR / 4;
  const pools: { name: string; niches: readonly Niche[] }[] = [
    { name: "all niches", niches: NICHES },
    { name: "brief niches", niches: BRIEF_NICHES },
    { name: "brief + comedy", niches: [...BRIEF_NICHES, "comedy"] },
    { name: "brief + beauty", niches: [...BRIEF_NICHES, "beauty_lifestyle"] },
  ];
  r.info("");
  r.info("  optimizer cross-check (objective: max unique reach, total fee ≤ budget):");
  let stable = true;
  const unstable: string[] = [];
  let cappedOnePerNiche: CreatorProfile[] | null = null;
  for (const cap of [Number.POSITIVE_INFINITY, feeCap]) {
    const capLabel = cap === Number.POSITIVE_INFINITY ? "no fee cap" : `fee ≤ ${int(cap)} €/creator`;
    const eligible = wave.filter((c) => c.rateEur <= cap);
    const onePerNiche = pickOnePerNiche(eligible, BRIEF_NICHES, VOLTZ_BUDGET_EUR, overlapOf);
    const onePerNicheMock = pickOnePerNiche(eligible.filter(isMock), BRIEF_NICHES, VOLTZ_BUDGET_EUR, overlapOf);
    if (cap !== Number.POSITIVE_INFINITY) cappedOnePerNiche = onePerNiche;
    const okOne = equalMix(onePerNiche, onePerNicheMock);
    if (!okOne) unstable.push(`one per brief niche, ${capLabel}`);
    stable &&= okOne;
    r.info(
      `    ${pad(`one per brief niche · ${capLabel}`, 50)}→ ${handles(onePerNiche)}  unique ${onePerNiche ? int(computeMix(onePerNiche, overlapOf).uniqueReach) : "—"}`,
    );
    for (const pool of pools) {
      const candidates = eligible.filter((c) => pool.niches.includes(c.niche));
      const best = pickBestAny(candidates, 4, VOLTZ_BUDGET_EUR, overlapOf);
      const bestMock = pickBestAny(candidates.filter(isMock), 4, VOLTZ_BUDGET_EUR, overlapOf);
      const ok = equalMix(best, bestMock);
      if (!ok) unstable.push(`any 4 of ${pool.name}, ${capLabel}`);
      stable &&= ok;
      r.info(
        `    ${pad(`any 4 · ${pool.name} · ${capLabel}`, 50)}→ ${handles(best)}  unique ${best ? int(computeMix(best, overlapOf).uniqueReach) : "—"}${ok ? "" : "   <-- EXTRA CREATOR SELECTED"}`,
      );
    }
  }
  r.must(
    stable,
    "extra creators (c…13–40) are never part of a reach-optimal Wave mix (one-per-niche + 4 candidate pools, with and without fee cap)",
    unstable.join("; "),
  );
  r.note(
    cappedOnePerNiche !== null &&
      sameSet(
        (cappedOnePerNiche as CreatorProfile[]).map((c) => c.id),
        DEMO_MIXES.voltz.optimized,
      ),
    `"one creator per brief niche, fee ≤ budget/4 (${int(feeCap)} €), max unique reach" reproduces mock VOLTZ_OPTIMIZED_IDS`,
  );

  return { naive, optimized, naiveMix, optimizedMix, gain };
}

/** Informational: the same naive / optimized pattern on the second tenant and for Lumina. */
function infoOtherStories(r: Report, d: SeedData) {
  r.section("Other stories (informational)");
  const overlapOf = overlapLookup(d.overlaps);
  const byId = new Map(d.creators.map((c) => [c.id, c]));
  const resolve = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((c): c is CreatorProfile => !!c);

  const luminaNaive = resolve(DEMO_MIXES.lumina.naive);
  const luminaOptimized = resolve(DEMO_MIXES.lumina.optimized);
  r.info("  Lumina Skin @ 9 000 € (Wave), mixes from mock-data:");
  r.info(MIX_HEADER);
  r.info(mixLine("naive", luminaNaive, computeMix(luminaNaive, overlapOf)));
  r.info(mixLine("optimized", luminaOptimized, computeMix(luminaOptimized, overlapOf)));
  const waveBeauty = d.creators
    .filter((c) => c.agencyId === AGENCY_IDS.wave && c.niche === "beauty_lifestyle")
    .sort((a, b) => b.followers - a.followers)
    .slice(0, 2)
    .map((c) => c.id);
  r.note(
    waveBeauty.every((id) => DEMO_MIXES.lumina.naive.includes(id)),
    "Lumina naive mix still contains the two biggest Wave beauty creators",
  );

  const nova = d.creators.filter((c) => c.agencyId === AGENCY_IDS.nova);
  const novaNaive = pickNaive(nova, NAIVE_NICHES, 4);
  const novaOptimized = pickOnePerNiche(nova, BRIEF_NICHES, VOLTZ_BUDGET_EUR, overlapOf) ?? [];
  const novaNaiveMix = computeMix(novaNaive, overlapOf);
  const novaOptimizedMix = computeMix(novaOptimized, overlapOf);
  r.info("");
  r.info("  Nova Records, same VOLTZ-style brief (naive = top-4 music + comedy, optimized = one per brief niche):");
  r.info(MIX_HEADER);
  r.info(mixLine("naive", novaNaive, novaNaiveMix));
  r.info(mixLine("optimized", novaOptimized, novaOptimizedMix));
  const novaGain = novaNaiveMix.uniqueReach > 0 ? novaOptimizedMix.uniqueReach / novaNaiveMix.uniqueReach - 1 : 0;
  r.note(novaGain >= 0.2, "Nova shows the same pattern (unique reach gain ≥ +20%)", `+${pct(novaGain, 2)}`);
}

/* ================================================================== */
/* Entry point                                                        */
/* ================================================================== */
export function runInvariants(d: SeedData): Report {
  const r = new Report();
  checkSchemas(r, d);
  checkRoster(r, d);
  checkOverlaps(r, d);
  checkCampaigns(r, d);
  checkRoundTrip(r, d);
  checkDemoStory(r, d.creators, d.overlaps);
  infoOtherStories(r, d);
  return r;
}
