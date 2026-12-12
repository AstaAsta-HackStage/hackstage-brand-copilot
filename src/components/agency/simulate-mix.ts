import type { MixMetrics, OverlapGraphData } from "@/types/schema";

/**
 * Mix metrics computed only from the graph the API returned (nodes + overlap edges), so any creator in
 * the live DB works, not just the 12 in mock-data. Same formula as computeMix (mock-data / P3 /api/match):
 *   uniqueReach = max(0, Σ followers − Σ_pairs overlapPct × min(f_a, f_b))
 * Nodes carry no avgViews, so estViews reuses the optimized mix's views-per-unique-reach ratio.
 */
export function graphMix(graph: OverlapGraphData, ids: readonly string[]): MixMetrics {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const overlap = new Map(graph.edges.map((e) => [[e.source, e.target].sort().join("|"), e.overlapPct]));
  const nodes = [...new Set(ids)].map((id) => byId.get(id)).filter((n) => n !== undefined);

  let totalCostEur = 0;
  let totalReach = 0;
  for (const n of nodes) {
    totalCostEur += n.rateEur;
    totalReach += n.followers;
  }
  let loss = 0;
  let overlapSum = 0;
  let pairs = 0;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const o = overlap.get([nodes[i].id, nodes[j].id].sort().join("|")) ?? 0;
      loss += o * Math.min(nodes[i].followers, nodes[j].followers);
      overlapSum += o;
      pairs++;
    }
  }
  const uniqueReach = Math.round(Math.max(0, totalReach - loss));
  const ref = graph.optimizedMix.uniqueReach > 0 ? graph.optimizedMix : graph.naiveMix;
  const viewsPerReach = ref.uniqueReach > 0 ? ref.estViews / ref.uniqueReach : 0;
  const estViews = Math.round(uniqueReach * viewsPerReach);

  return {
    creatorIds: nodes.map((n) => n.id),
    totalCostEur,
    totalReach,
    uniqueReach,
    avgOverlapPct: pairs > 0 ? Math.round((overlapSum / pairs) * 1e4) / 1e4 : 0,
    estViews,
    cpvEur: estViews > 0 ? Math.round((totalCostEur / estViews) * 1e4) / 1e4 : 0,
  };
}

/** One creator's share of the mix's unique reach (each shared audience split evenly between the pair). */
export function graphCreatorReach(graph: OverlapGraphData, creatorId: string, mixIds: readonly string[]): number {
  const me = graph.nodes.find((n) => n.id === creatorId);
  if (!me) return 0;
  let loss = 0;
  for (const e of graph.edges) {
    const other = e.source === creatorId ? e.target : e.target === creatorId ? e.source : null;
    if (!other || !mixIds.includes(other)) continue;
    const f = graph.nodes.find((n) => n.id === other)?.followers ?? 0;
    loss += 0.5 * e.overlapPct * Math.min(me.followers, f);
  }
  return Math.round(Math.max(0, me.followers - loss));
}

/**
 * Live budget what-if on top of the optimizer's result (P3 /api/match).
 * - At the campaign budget it returns the optimized mix unchanged.
 * - Lower budget: drop the creator with the least unique reach per euro until it fits.
 * - Higher budget: add candidates from niches not yet covered, best marginal unique reach per euro first.
 */
export function simulateMix(graph: OverlapGraphData, campaignBudget: number, budget: number): MixMetrics {
  if (budget === campaignBudget) return graph.optimizedMix;
  const node = new Map(graph.nodes.map((n) => [n.id, n]));
  const mixOf = (ids: readonly string[]) => graphMix(graph, ids);
  let ids = [...graph.optimizedMix.creatorIds];

  while (ids.length > 0 && mixOf(ids).totalCostEur > budget) {
    const reach = mixOf(ids).uniqueReach;
    let worst = ids[0];
    let worstScore = Infinity;
    for (const id of ids) {
      const score = (reach - mixOf(ids.filter((x) => x !== id)).uniqueReach) / Math.max(node.get(id)?.rateEur ?? 0, 1);
      if (score < worstScore) {
        worstScore = score;
        worst = id;
      }
    }
    ids = ids.filter((x) => x !== worst);
  }

  if (budget > campaignBudget) {
    for (;;) {
      const mix = mixOf(ids);
      const niches = new Set(ids.map((id) => node.get(id)?.niche));
      let best: string | null = null;
      let bestScore = 0;
      for (const n of graph.nodes) {
        if (ids.includes(n.id) || niches.has(n.niche)) continue;
        if (mix.totalCostEur + n.rateEur > budget) continue;
        const gain = mixOf([...ids, n.id]).uniqueReach - mix.uniqueReach;
        const score = gain / Math.max(n.rateEur, 1);
        if (gain > 0 && score > bestScore) {
          bestScore = score;
          best = n.id;
        }
      }
      if (!best) break;
      ids = [...ids, best];
    }
  }

  return mixOf(ids);
}
