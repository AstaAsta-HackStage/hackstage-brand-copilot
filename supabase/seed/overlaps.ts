/**
 * Audience-overlap matrix generator (owner: P1) — deterministic, same agency only, a < b.
 *
 * Ranges per niche pair (the demo story depends on them):
 *   music ↔ music            0.38 – 0.55   (same festival/trap crowd → the "naive" trap)
 *   comedy ↔ comedy          0.20 – 0.30
 *   music ↔ comedy           0.15 – 0.25
 *   gaming_tech ↔ beauty     0.04 – 0.08
 *   fitness ↔ gaming_tech    0.03 – 0.07
 *   food_street ↔ anyone     0.08 – 0.14   (the bridge niche, incl. food ↔ food)
 *   other cross-niche pairs  0.03 – 0.10
 *   gaming ↔ gaming, fitness ↔ fitness, beauty ↔ beauty: same-niche defaults below.
 * Pairs listed in mock-data's MOCK_OVERLAPS keep the mock value (UI mock === DB).
 */
import type { CreatorProfile, Niche } from "@/types/schema";
import { keyedRandom } from "./prng";
import { pairKey, type SeedOverlap } from "./reach";

/** Fixed PRNG seed — change it and every generated overlap changes. */
export const OVERLAP_SEED = 20261212;

export type OverlapRange = readonly [min: number, max: number];

const FOOD_BRIDGE: OverlapRange = [0.08, 0.14];
const CROSS_NICHE_DEFAULT: OverlapRange = [0.03, 0.1];

/** Keys are the two niches sorted alphabetically and joined with "|". */
const NICHE_PAIR_RANGES: Record<string, OverlapRange> = {
  "music|music": [0.38, 0.55],
  "comedy|comedy": [0.2, 0.3],
  "comedy|music": [0.15, 0.25],
  "beauty_lifestyle|gaming_tech": [0.04, 0.08],
  "fitness_sports|gaming_tech": [0.03, 0.07],
  // Same-niche pairs the brief leaves open: clearly above cross-niche, below music ↔ music.
  "gaming_tech|gaming_tech": [0.24, 0.36],
  "fitness_sports|fitness_sports": [0.2, 0.32],
  "beauty_lifestyle|beauty_lifestyle": [0.26, 0.4],
};

export const nichePairKey = (x: Niche, y: Niche) => (x < y ? `${x}|${y}` : `${y}|${x}`);

export function overlapRange(x: Niche, y: Niche): OverlapRange {
  if (x === "food_street" || y === "food_street") return FOOD_BRIDGE;
  return NICHE_PAIR_RANGES[nichePairKey(x, y)] ?? CROSS_NICHE_DEFAULT;
}

export type GeneratedOverlap = SeedOverlap & {
  /** "mock" = value copied from MOCK_OVERLAPS, "prng" = drawn from the niche-pair range. */
  source: "mock" | "prng";
  nichePair: string;
};

/**
 * Every same-agency pair gets exactly one row with creator a < creator b (uuid string order,
 * which is also Postgres' uuid order). `overrides` maps pairKey(a, b) → overlapPct.
 */
export function generateOverlaps(
  creators: readonly CreatorProfile[],
  overrides: ReadonlyMap<string, number> = new Map(),
): GeneratedOverlap[] {
  const sorted = [...creators].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
  const out: GeneratedOverlap[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (a.agencyId !== b.agencyId) continue;
      const key = pairKey(a.id, b.id);
      const nichePair = nichePairKey(a.niche, b.niche);
      const override = overrides.get(key);
      if (override !== undefined) {
        out.push({ agencyId: a.agencyId, a: a.id, b: b.id, overlapPct: override, source: "mock", nichePair });
        continue;
      }
      const [min, max] = overlapRange(a.niche, b.niche);
      const u = keyedRandom(OVERLAP_SEED, key);
      const overlapPct = Math.round((min + u * (max - min)) * 1000) / 1000;
      out.push({ agencyId: a.agencyId, a: a.id, b: b.id, overlapPct, source: "prng", nichePair });
    }
  }
  return out.sort((p, q) =>
    p.agencyId !== q.agencyId ? (p.agencyId < q.agencyId ? -1 : 1) : p.a !== q.a ? (p.a < q.a ? -1 : 1) : p.b < q.b ? -1 : 1,
  );
}
