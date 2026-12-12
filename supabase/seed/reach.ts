/**
 * Unique-reach model (owner: P1, shared with P3's optimizer) — pure functions, no I/O.
 *
 *   uniqueReach = Σ followers − Σ_pairs overlapPct × min(followers_a, followers_b)
 *
 * The seed uses it to PROVE the demo story before anything is written to the DB:
 * naive mix (top-4 music+comedy by followers) ≈ 42% average overlap, optimized mix
 * (music + gaming_tech + fitness_sports + food_street) ≈ 8%, ≥ +30% unique reach.
 */
import type { CreatorProfile, MixMetrics, Niche } from "@/types/schema";

export type SeedOverlap = { agencyId: string; a: string; b: string; overlapPct: number };

/** Order-independent key for a creator pair. */
export const pairKey = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);

export type OverlapOf = (x: string, y: string) => number;

/** Lookup for pairwise overlap; pairs without a row count as 0 (no shared audience). */
export function overlapLookup(overlaps: readonly Pick<SeedOverlap, "a" | "b" | "overlapPct">[]): OverlapOf {
  const byPair = new Map(overlaps.map((o) => [pairKey(o.a, o.b), o.overlapPct]));
  return (x, y) => byPair.get(pairKey(x, y)) ?? 0;
}

export function pairsOf<T>(items: readonly T[]): [T, T][] {
  const out: [T, T][] = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) out.push([items[i], items[j]]);
  return out;
}

const round = (n: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/**
 * MixMetrics for a set of creators (same definitions as mock-data's MOCK_GRAPH_VOLTZ):
 *  - totalReach   = Σ followers
 *  - uniqueReach  = Σ followers − Σ_pairs overlap × min(f_a, f_b)
 *  - avgOverlapPct = mean pairwise overlap inside the mix
 *  - estViews     = Σ avgViews scaled by the unique share (uniqueReach / totalReach)
 *  - cpvEur       = totalCostEur / estViews
 */
export function computeMix(creators: readonly CreatorProfile[], overlapOf: OverlapOf): MixMetrics {
  const totalCostEur = creators.reduce((s, c) => s + c.rateEur, 0);
  const totalReach = creators.reduce((s, c) => s + c.followers, 0);
  const totalViews = creators.reduce((s, c) => s + c.avgViews, 0);
  const pairs = pairsOf(creators);
  let lost = 0;
  let overlapSum = 0;
  for (const [a, b] of pairs) {
    const o = overlapOf(a.id, b.id);
    lost += o * Math.min(a.followers, b.followers);
    overlapSum += o;
  }
  const uniqueReach = Math.round(Math.max(0, totalReach - lost));
  const estViews = totalReach > 0 ? Math.round(totalViews * (uniqueReach / totalReach)) : 0;
  return {
    creatorIds: creators.map((c) => c.id),
    totalCostEur,
    totalReach,
    uniqueReach,
    avgOverlapPct: pairs.length ? round(overlapSum / pairs.length, 4) : 0,
    estViews,
    cpvEur: estViews > 0 ? round(totalCostEur / estViews, 4) : 0,
  };
}

const byFollowersDesc = (a: CreatorProfile, b: CreatorProfile) => b.followers - a.followers || (a.id < b.id ? -1 : 1);

/** Naive pick: the `count` biggest creators (by followers) in the brief's obvious niches. */
export function pickNaive(pool: readonly CreatorProfile[], niches: readonly Niche[], count: number): CreatorProfile[] {
  return pool
    .filter((c) => niches.includes(c.niche))
    .sort(byFollowersDesc)
    .slice(0, count);
}

/**
 * Optimized pick: exactly one creator per niche in `niches`, total fee ≤ budget,
 * maximising unique reach (exhaustive — the pool is tiny). Ties → cheaper mix → lower ids.
 */
export function pickOnePerNiche(
  pool: readonly CreatorProfile[],
  niches: readonly Niche[],
  budgetEur: number,
  overlapOf: OverlapOf,
): CreatorProfile[] | null {
  const groups = niches.map((n) => pool.filter((c) => c.niche === n).sort(byFollowersDesc));
  let best: { mix: CreatorProfile[]; unique: number; cost: number } | null = null;
  const walk = (depth: number, mix: CreatorProfile[], cost: number) => {
    if (cost > budgetEur) return;
    if (depth === groups.length) {
      const unique = computeMix(mix, overlapOf).uniqueReach;
      if (!best || unique > best.unique || (unique === best.unique && cost < best.cost)) {
        best = { mix: [...mix], unique, cost };
      }
      return;
    }
    for (const c of groups[depth]) walk(depth + 1, [...mix, c], cost + c.rateEur);
  };
  walk(0, [], 0);
  return (best as { mix: CreatorProfile[] } | null)?.mix ?? null;
}

/** Best mix of exactly `size` creators from the whole pool within budget (any niches) — informational. */
export function pickBestAny(
  pool: readonly CreatorProfile[],
  size: number,
  budgetEur: number,
  overlapOf: OverlapOf,
): CreatorProfile[] | null {
  const sorted = [...pool].sort(byFollowersDesc);
  let best: { mix: CreatorProfile[]; unique: number; cost: number } | null = null;
  const walk = (start: number, mix: CreatorProfile[], cost: number) => {
    if (cost > budgetEur) return;
    if (mix.length === size) {
      const unique = computeMix(mix, overlapOf).uniqueReach;
      if (!best || unique > best.unique || (unique === best.unique && cost < best.cost)) {
        best = { mix: [...mix], unique, cost };
      }
      return;
    }
    for (let i = start; i < sorted.length; i++) walk(i + 1, [...mix, sorted[i]], cost + sorted[i].rateEur);
  };
  walk(0, [], 0);
  return (best as { mix: CreatorProfile[] } | null)?.mix ?? null;
}
