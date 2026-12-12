import { computeMix, getCreator } from "@/lib/mock-data";
import type { MixMetrics, OverlapGraphData } from "@/types/schema";

/**
 * Live budget what-if on top of the optimizer's result (P3 /api/match).
 * - At the campaign budget it returns the optimized mix unchanged.
 * - Lower budget: drop the creator with the least unique reach per euro until it fits.
 * - Higher budget: add candidates from niches not yet covered, best marginal unique reach per euro first.
 */
export function simulateMix(graph: OverlapGraphData, campaignBudget: number, budget: number): MixMetrics {
  let ids = [...graph.optimizedMix.creatorIds];
  const rate = (id: string) => getCreator(id)?.rateEur ?? 0;

  while (ids.length > 0 && computeMix(ids).totalCostEur > budget) {
    const reach = computeMix(ids).uniqueReach;
    let worst = ids[0];
    let worstScore = Infinity;
    for (const id of ids) {
      const without = ids.filter((x) => x !== id);
      const score = (reach - computeMix(without).uniqueReach) / Math.max(rate(id), 1);
      if (score < worstScore) {
        worstScore = score;
        worst = id;
      }
    }
    ids = ids.filter((x) => x !== worst);
  }

  if (budget > campaignBudget) {
    for (;;) {
      const mix = computeMix(ids);
      const niches = new Set(ids.map((id) => getCreator(id)?.niche));
      let best: string | null = null;
      let bestScore = 0;
      for (const node of graph.nodes) {
        if (ids.includes(node.id) || niches.has(node.niche)) continue;
        if (mix.totalCostEur + node.rateEur > budget) continue;
        const gain = computeMix([...ids, node.id]).uniqueReach - mix.uniqueReach;
        const score = gain / Math.max(node.rateEur, 1);
        if (gain > 0 && score > bestScore) {
          bestScore = score;
          best = node.id;
        }
      }
      if (!best) break;
      ids = [...ids, best];
    }
  }

  return computeMix(ids);
}
