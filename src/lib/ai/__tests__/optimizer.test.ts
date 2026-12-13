import assert from "node:assert/strict";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import { getFallbackConcepts } from "../fallback";
import {
  buildOverlapLookup,
  clearAiCaches,
  computeCreatorUniqueReach,
  computeMixMetrics,
  mixForBrandChoice,
  optimizeCreatorMix,
} from "../optimizer";
import { MatchRouteInputSchema } from "../schemas";
import {
  AGENCY_IDS,
  LUMINA_NAIVE_IDS,
  LUMINA_OPTIMIZED_IDS,
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_VOLTZ,
  MOCK_CAMPAIGNS,
  MOCK_CREATORS,
  MOCK_OVERLAPS,
  VOLTZ_NAIVE_IDS,
  VOLTZ_OPTIMIZED_IDS,
} from "../../mock-data";
import { SEED_CREATORS, SEED_OVERLAPS } from "../../../../supabase/seed/data";
import {
  AI_LABEL,
  MixMetricsSchema,
  OverlapGraphDataSchema,
  TikTokConceptSchema,
  type CreatorProfile,
} from "../../../types/schema";

const seedEdges = SEED_OVERLAPS.map((o) => ({
  source: o.a,
  target: o.b,
  overlapPct: o.overlapPct,
}));

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join(",") === [...b].sort().join(",");
}

async function runTests() {
  clearAiCaches();

  {
    const res = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 15_000,
      maxCreators: 4,
      creators: MOCK_CREATORS,
      overlaps: MOCK_OVERLAPS,
    });
    OverlapGraphDataSchema.parse(res.graph);
    assert.ok(sameIds(res.graph.naiveMix.creatorIds, VOLTZ_NAIVE_IDS));
    assert.ok(sameIds(res.graph.optimizedMix.creatorIds, VOLTZ_OPTIMIZED_IDS));
    assert.ok(res.graph.naiveMix.avgOverlapPct >= 0.4 && res.graph.naiveMix.avgOverlapPct <= 0.45);
    assert.ok(res.graph.optimizedMix.avgOverlapPct >= 0.06 && res.graph.optimizedMix.avgOverlapPct <= 0.1);
    assert.ok(res.graph.savingsPct >= 0.35);

    const perCreatorSum = res.optimizedCreators.reduce(
      (sum, c) => sum + computeCreatorUniqueReach(c.id, res.optimizedCreators, res.overlapOf),
      0,
    );
    assert.ok(Math.abs(perCreatorSum - res.graph.optimizedMix.uniqueReach) <= res.optimizedCreators.length);
    console.log("[PASS] Test 1: VOLTZ @ 15k on mock data + per-creator uniqueReach sum");
  }

  {
    const res = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 15_000,
      maxCreators: 4,
      creators: SEED_CREATORS,
      overlaps: seedEdges,
    });
    OverlapGraphDataSchema.parse(res.graph);
    assert.ok(sameIds(res.graph.optimizedMix.creatorIds, VOLTZ_OPTIMIZED_IDS));
    assert.ok(res.graph.savingsPct >= 0.34);
    console.log("[PASS] Test 2: VOLTZ @ 15k on 40 seeded creators");
  }

  {
    const mockRes = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_LUMINA,
      budgetEur: 9_000,
      maxCreators: 4,
      creators: MOCK_CREATORS,
      overlaps: MOCK_OVERLAPS,
    });
    assert.ok(sameIds(mockRes.graph.naiveMix.creatorIds, LUMINA_NAIVE_IDS));

    const res = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_LUMINA,
      budgetEur: 9_000,
      maxCreators: 4,
      creators: SEED_CREATORS,
      overlaps: seedEdges,
    });
    OverlapGraphDataSchema.parse(res.graph);
    assert.ok(res.graph.naiveMix.creatorIds.includes(LUMINA_NAIVE_IDS[0]));
    assert.ok(res.graph.naiveMix.creatorIds.includes(LUMINA_NAIVE_IDS[1]));
    assert.ok(sameIds(res.graph.optimizedMix.creatorIds, LUMINA_OPTIMIZED_IDS));
    assert.ok(res.graph.optimizedMix.uniqueReach > res.graph.naiveMix.uniqueReach);
    assert.ok(res.graph.optimizedMix.avgOverlapPct < res.graph.naiveMix.avgOverlapPct);
    console.log("[PASS] Test 3: Lumina Skin @ 9k on mock & 40 seeded creators");
  }

  {
    const nova = optimizeCreatorMix({
      agencyId: AGENCY_IDS.nova,
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 15_000,
      maxCreators: 4,
      creators: SEED_CREATORS,
      overlaps: seedEdges,
    });
    OverlapGraphDataSchema.parse(nova.graph);
    assert.ok(nova.optimizedCreators.every((c) => c.agencyId === AGENCY_IDS.nova));
    assert.ok(nova.naiveCreators.every((c) => c.agencyId === AGENCY_IDS.nova));
    const waveIds = new Set(
      SEED_CREATORS.filter((c) => c.agencyId === AGENCY_IDS.wave).map((c) => c.id),
    );
    assert.ok(nova.graph.nodes.every((n) => !waveIds.has(n.id)));
    assert.ok(nova.graph.optimizedMix.uniqueReach > nova.graph.naiveMix.uniqueReach);
    console.log("[PASS] Test 4: Strict multi-tenant isolation (Nova vs Wave)");
  }

  {
    const start = performance.now();
    for (const budget of [500, 6000, 9000, 12000, 15000, 20000, 25000]) {
      const res = optimizeCreatorMix({
        agencyId: AGENCY_IDS.wave,
        brief: MOCK_BRIEF_VOLTZ,
        budgetEur: budget,
        maxCreators: budget >= 20000 ? 6 : 4,
        creators: SEED_CREATORS,
        overlaps: seedEdges,
      });
      OverlapGraphDataSchema.parse(res.graph);
      assert.ok(res.graph.optimizedMix.creatorIds.length >= 1);
      assert.ok(Number.isFinite(res.graph.optimizedMix.cpvEur));
      assert.ok(Number.isFinite(res.graph.savingsPct));
    }
    const elapsedPerStep = (performance.now() - start) / 7;
    assert.ok(elapsedPerStep < 25, `Slider step too slow: ${elapsedPerStep}ms`);
    console.log(`[PASS] Test 5: Budget slider sweep (${elapsedPerStep.toFixed(2)}ms/step)`);
  }

  {
    const zeroCreator: CreatorProfile = {
      id: "c0000000-0000-4000-8000-000000000098",
      agencyId: AGENCY_IDS.wave,
      handle: "@zero.one",
      fullName: "Zero One",
      niche: "gaming_tech",
      tone: "calm",
      followers: 0,
      avgViews: 0,
      engagementRate: 0,
      rateEur: 500,
      audienceClusters: ["pc_gamers_ro", "iasi_students"],
      brandSafetyScore: 90,
    };
    const secondCreator: CreatorProfile = {
      id: "c0000000-0000-4000-8000-000000000099",
      agencyId: AGENCY_IDS.wave,
      handle: "@second.two",
      fullName: "Second Two",
      niche: "fitness_sports",
      tone: "hype",
      followers: 100_000,
      avgViews: 25_000,
      engagementRate: 0.05,
      rateEur: 1_000,
      audienceClusters: ["pc_gamers_ro", "gym_goers_cluj"],
      brandSafetyScore: 95,
    };
    const jaccardRes = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 5_000,
      maxCreators: 2,
      creators: [zeroCreator, secondCreator],
      overlaps: [],
    });
    OverlapGraphDataSchema.parse(jaccardRes.graph);
    assert.ok(jaccardRes.graph.edges.length === 1);
    assert.ok(jaccardRes.graph.edges[0].overlapPct > 0);
    assert.ok(Number.isFinite(jaccardRes.graph.optimizedMix.cpvEur));

    const normRes = optimizeCreatorMix({
      agencyId: AGENCY_IDS.wave,
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 5_000,
      maxCreators: 2,
      creators: [zeroCreator, secondCreator],
      overlaps: [{ source: secondCreator.id, target: zeroCreator.id, overlapPct: 42 }],
    });
    assert.equal(normRes.graph.edges[0].overlapPct, 0.42);
    console.log("[PASS] Test 6: Overlap normalization (0..100 + reverse order), Jaccard & 0-view guards");
  }

  {
    const badSchema = MatchRouteInputSchema.safeParse({
      agencyId: "bad-id",
      budgetEur: -10,
    });
    assert.equal(badSchema.success, false);

    const okSchema = MatchRouteInputSchema.safeParse({
      agencyId: "wave-talent-lab",
      brief: MOCK_BRIEF_VOLTZ,
      budgetEur: 15_000,
      maxCreators: 4,
      includeConcepts: false,
    });
    assert.equal(okSchema.success, true);

    const selectedWave = MOCK_CREATORS.filter((c) =>
      VOLTZ_OPTIMIZED_IDS.includes(c.id as (typeof VOLTZ_OPTIMIZED_IDS)[number]),
    );
    const demoConcepts = getFallbackConcepts(selectedWave, MOCK_BRIEF_VOLTZ);
    assert.equal(demoConcepts.length, 12);
    for (const c of demoConcepts) {
      const parsed = TikTokConceptSchema.parse(c);
      assert.equal(parsed.aiLabel, AI_LABEL);
      assert.ok(parsed.cta.includes("#ad #parteneriat"));
    }
    console.log(
      "[PASS] Test 7: MatchRouteInputSchema validation & deterministic Demo Safe 12 concepts",
    );
  }

  {
    for (const camp of MOCK_CAMPAIGNS) {
      const expected = camp.matchSummary!.optimizedMix;
      const computed = mixForBrandChoice(camp);
      MixMetricsSchema.parse(computed);
      assert.deepEqual(computed.creatorIds, expected.creatorIds);
      assert.equal(computed.totalCostEur, expected.totalCostEur);
      assert.equal(computed.totalReach, expected.totalReach);
      assert.equal(computed.uniqueReach, expected.uniqueReach);
      assert.equal(computed.avgOverlapPct, expected.avgOverlapPct);
      assert.equal(computed.estViews, expected.estViews);
      assert.equal(computed.cpvEur, expected.cpvEur);
    }

    const trotix = MOCK_CAMPAIGNS[2];
    const rejectedId = trotix.creators[0].creatorId;
    const oneRejected = {
      ...trotix,
      creators: trotix.creators.map((cc, idx) =>
        idx === 0 ? { ...cc, brandStatus: "rejected" as const } : cc,
      ),
    };
    const resOneRejected = mixForBrandChoice(oneRejected);
    MixMetricsSchema.parse(resOneRejected);
    assert.equal(resOneRejected.creatorIds.length, 3);
    assert.equal(resOneRejected.creatorIds.includes(rejectedId), false);
    const origOpt = trotix.matchSummary!.optimizedMix;
    assert.ok(resOneRejected.totalCostEur < origOpt.totalCostEur);
    assert.ok(resOneRejected.uniqueReach < origOpt.uniqueReach);

    const remainingProfiles = oneRejected.creators
      .filter((cc) => cc.brandStatus !== "rejected")
      .map((cc) => cc.creator!);
    const { overlapOf } = buildOverlapLookup(trotix.matchSummary!.edges, remainingProfiles);
    const expectedReduced = computeMixMetrics(remainingProfiles, overlapOf);
    assert.deepEqual(resOneRejected, expectedReduced);

    const allRejected = {
      ...trotix,
      creators: trotix.creators.map((cc) => ({
        ...cc,
        brandStatus: "rejected" as const,
      })),
    };
    const resAllRejected = mixForBrandChoice(allRejected);
    assert.deepEqual(resAllRejected, {
      creatorIds: [],
      totalCostEur: 0,
      totalReach: 0,
      uniqueReach: 0,
      avgOverlapPct: 0,
      estViews: 0,
      cpvEur: 0,
    });
    assert.equal(Number.isFinite(resAllRejected.cpvEur), true);

    const undefinedStatuses = {
      ...trotix,
      creators: trotix.creators.map((cc) => ({
        ...cc,
        brandStatus: undefined,
      })),
    };
    assert.equal(mixForBrandChoice(undefinedStatuses).creatorIds.length, 4);

    const missingCreatorObject = {
      ...trotix,
      creators: trotix.creators.map((cc, idx) =>
        idx === 0 ? { ...cc, creator: undefined } : cc,
      ),
    };
    const resFallbackNode = mixForBrandChoice(missingCreatorObject);
    MixMetricsSchema.parse(resFallbackNode);
    assert.equal(resFallbackNode.creatorIds.length, 4);
    assert.equal(resFallbackNode.totalReach, origOpt.totalReach);
    assert.equal(resFallbackNode.totalCostEur, origOpt.totalCostEur);

    assert.equal(
      trotix.creators.every((cc) => cc.brandStatus === "pending"),
      true,
    );

    console.log(
      "[PASS] Test 8: mixForBrandChoice matches seed, handles rejected/empty/undefined/node-fallback & preserves immutability",
    );
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
