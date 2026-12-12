import assert from "node:assert/strict";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import {
  clearAiCaches,
  computeCreatorUniqueReach,
  optimizeCreatorMix,
} from "../optimizer";
import { POST as matchPost } from "../../../app/api/match/route";
import {
  AGENCY_IDS,
  LUMINA_NAIVE_IDS,
  LUMINA_OPTIMIZED_IDS,
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_VOLTZ,
  MOCK_CREATORS,
  MOCK_OVERLAPS,
  VOLTZ_NAIVE_IDS,
  VOLTZ_OPTIMIZED_IDS,
} from "../../mock-data";
import { SEED_CREATORS, SEED_OVERLAPS } from "../../../../supabase/seed/data";
import {
  AI_LABEL,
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
    const badReq = new Request("http://localhost:3000/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId: "bad-id", budgetEur: -10 }),
    });
    const badRes = await matchPost(badReq);
    assert.equal(badRes.status, 400);

    const sliderReq = new Request("http://localhost:3000/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agencyId: "wave-talent-lab",
        brief: MOCK_BRIEF_VOLTZ,
        budgetEur: 15_000,
        maxCreators: 4,
        includeConcepts: false,
      }),
    });
    const sliderRes = await matchPost(sliderReq);
    assert.equal(sliderRes.status, 200);
    const sliderJson = (await sliderRes.json()) as {
      graph: unknown;
      concepts: unknown[];
      meta: { source: string; ms: number };
    };
    const parsedGraph = OverlapGraphDataSchema.parse(sliderJson.graph);
    assert.ok(sameIds(parsedGraph.optimizedMix.creatorIds, VOLTZ_OPTIMIZED_IDS));
    assert.equal(sliderJson.concepts.length, 0);

    const fastSliderReq = new Request("http://localhost:3000/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agencyId: "wave-talent-lab",
        brief: MOCK_BRIEF_VOLTZ,
        budgetEur: 16_000,
        maxCreators: 4,
        includeConcepts: false,
      }),
    });
    const fastSliderRes = await matchPost(fastSliderReq);
    assert.equal(fastSliderRes.status, 200);
    const fastJson = (await fastSliderRes.json()) as { meta: { ms: number } };
    assert.ok(fastJson.meta.ms < 50, `Warm slider call took ${fastJson.meta.ms}ms`);

    const demoReq = new Request("http://localhost:3000/api/match?demoSafe=1", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: "hs_demo_safe=1",
      },
      body: JSON.stringify({
        agencyId: AGENCY_IDS.wave,
        campaignId: "demo-voltz",
        brief: MOCK_BRIEF_VOLTZ,
        budgetEur: 15_000,
        maxCreators: 4,
        includeConcepts: true,
        persist: true,
      }),
    });
    const demoRes = await matchPost(demoReq);
    assert.equal(demoRes.status, 200);
    const demoJson = (await demoRes.json()) as {
      concepts: unknown[];
      meta: { source: string };
    };
    assert.equal(demoJson.meta.source, "cache");
    assert.equal(demoJson.concepts.length, 12);
    for (const c of demoJson.concepts) {
      const parsed = TikTokConceptSchema.parse(c);
      assert.equal(parsed.aiLabel, AI_LABEL);
      assert.ok(parsed.cta.includes("#ad #parteneriat"));
    }
    console.log(
      `[PASS] Test 7: POST /api/match (400 validation, live Supabase, warm slider ${fastJson.meta.ms}ms, Demo Safe 12 concepts)`,
    );
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
