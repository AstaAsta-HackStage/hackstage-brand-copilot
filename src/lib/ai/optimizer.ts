import type { GoogleGenAI } from "@google/genai";
import {
  NICHES,
  OverlapGraphDataSchema,
  type BriefExtracted,
  type CampaignDetail,
  type CreatorProfile,
  type GraphEdge,
  type GraphNode,
  type MixMetrics,
  type Niche,
  type OverlapGraphData,
} from "@/types/schema";

export class SimpleLruCache<K, V> {
  private readonly store = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries = 64,
    private readonly ttlMs = 10 * 60 * 1000,
  ) {}

  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  clear(): void {
    this.store.clear();
  }
}

export const briefEmbeddingCache = new SimpleLruCache<string, number[]>(64, 10 * 60 * 1000);
export const agencyMatchCache = new SimpleLruCache<
  string,
  { creators: CreatorProfile[]; overlaps: GraphEdge[]; hasEmbeddings: boolean }
>(16, 5 * 60 * 1000);

export function clearAiCaches(): void {
  briefEmbeddingCache.clear();
  agencyMatchCache.clear();
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function normalizeOverlapValue(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.min(0.95, Math.max(0, round4(normalized)));
}

export function l2Normalize(values: readonly number[]): number[] {
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error("Cannot L2-normalize a zero or non-finite embedding");
  }
  return values.map((v) => v / norm);
}

export async function embedBriefCached(
  brief: BriefExtracted,
  ai: GoogleGenAI,
): Promise<number[] | null> {
  const queryText = `${brief.industry}. ${brief.objective} Target audience: ${brief.targetAudience}`.trim();
  const cached = briefEmbeddingCache.get(queryText);
  if (cached) return cached;

  const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: [queryText],
    config: {
      taskType: "RETRIEVAL_QUERY",
      outputDimensionality: 768,
    },
  });

  const rawValues = response.embeddings?.[0]?.values;
  if (!rawValues || rawValues.length !== 768) {
    return null;
  }
  const normalized = l2Normalize(rawValues);
  briefEmbeddingCache.set(queryText, normalized);
  return normalized;
}

export type OverlapInput = {
  source: string;
  target: string;
  overlapPct: number;
};

export type OverlapOf = (a: string, b: string) => number;

function jaccardOverlap(a: CreatorProfile, b: CreatorProfile): number {
  if (a.audienceClusters.length === 0 || b.audienceClusters.length === 0) return 0;
  const setA = new Set(a.audienceClusters);
  const setB = new Set(b.audienceClusters);
  let intersection = 0;
  for (const cluster of setA) {
    if (setB.has(cluster)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  if (union <= 0) return 0;
  return round4(0.45 * (intersection / union));
}

export function buildOverlapLookup(
  overlaps: readonly OverlapInput[],
  creators: readonly CreatorProfile[] = [],
): { overlapOf: OverlapOf; normalizedEdges: GraphEdge[] } {
  const byPair = new Map<string, number>();
  const edgeMap = new Map<string, GraphEdge>();

  for (const edge of overlaps) {
    if (!edge.source || !edge.target || edge.source === edge.target) continue;
    const [source, target] = edge.source < edge.target ? [edge.source, edge.target] : [edge.target, edge.source];
    const pct = normalizeOverlapValue(edge.overlapPct);
    const key = pairKey(source, target);
    byPair.set(key, pct);
    edgeMap.set(key, {
      id: `${source}-${target}`,
      source,
      target,
      overlapPct: pct,
    });
  }

  const creatorById = new Map(creators.map((c) => [c.id, c]));
  const hasExplicitRows = byPair.size > 0;

  const overlapOf: OverlapOf = (a, b) => {
    if (a === b) return 0;
    const hit = byPair.get(pairKey(a, b));
    if (hit !== undefined) return hit;
    if (hasExplicitRows) return 0;
    const ca = creatorById.get(a);
    const cb = creatorById.get(b);
    return ca && cb ? jaccardOverlap(ca, cb) : 0;
  };

  return { overlapOf, normalizedEdges: Array.from(edgeMap.values()) };
}

export function computeMixMetrics(
  creators: readonly CreatorProfile[],
  overlapOf: OverlapOf,
): MixMetrics {
  const seen = new Set<string>();
  const uniqueCreators: CreatorProfile[] = [];
  for (const c of creators) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      uniqueCreators.push(c);
    }
  }

  let totalCostEur = 0;
  let totalReach = 0;
  let sumAvgViews = 0;
  for (const c of uniqueCreators) {
    totalCostEur += Math.max(0, c.rateEur);
    totalReach += Math.max(0, c.followers);
    sumAvgViews += Math.max(0, c.avgViews);
  }

  let overlapLoss = 0;
  let overlapSum = 0;
  let pairs = 0;
  for (let i = 0; i < uniqueCreators.length; i++) {
    for (let j = i + 1; j < uniqueCreators.length; j++) {
      const a = uniqueCreators[i];
      const b = uniqueCreators[j];
      const o = overlapOf(a.id, b.id);
      overlapLoss += o * Math.min(Math.max(0, a.followers), Math.max(0, b.followers));
      overlapSum += o;
      pairs++;
    }
  }

  const uniqueReach = Math.round(Math.max(0, totalReach - overlapLoss));
  const estViews = totalReach > 0 ? Math.round((sumAvgViews * uniqueReach) / totalReach) : 0;
  const cpvEur = estViews > 0 ? round4(totalCostEur / estViews) : 0;

  return {
    creatorIds: uniqueCreators.map((c) => c.id),
    totalCostEur,
    totalReach,
    uniqueReach,
    avgOverlapPct: pairs > 0 ? round4(overlapSum / pairs) : 0,
    estViews,
    cpvEur,
  };
}

export function computeCreatorUniqueReach(
  creatorId: string,
  mixCreators: readonly CreatorProfile[],
  overlapOf: OverlapOf,
): number {
  const me = mixCreators.find((c) => c.id === creatorId);
  if (!me) return 0;
  let loss = 0;
  const seen = new Set<string>();
  for (const other of mixCreators) {
    if (other.id === me.id || seen.has(other.id)) continue;
    seen.add(other.id);
    loss += 0.5 * overlapOf(me.id, other.id) * Math.min(Math.max(0, me.followers), Math.max(0, other.followers));
  }
  return Math.round(Math.max(0, Math.max(0, me.followers) - loss));
}

const NICHE_KEYWORDS: Record<Niche, readonly string[]> = {
  music: ["music", "trap", "festival", "concert", "beat", "audio", "energy", "energizant", "gen-z", "nightlife"],
  comedy: ["comedy", "meme", "sketch", "student", "humour", "funny", "vlog", "exam", "sesiune"],
  gaming_tech: ["gaming", "esports", "tech", "pc", "setup", "fps", "energy", "energizant", "student"],
  fitness_sports: ["fitness", "gym", "sport", "run", "protein", "health", "energy", "energizant", "workout", "clean"],
  beauty_lifestyle: ["beauty", "skin", "skincare", "serum", "glow", "routine", "niacinamide", "cosmetic", "sensibil"],
  food_street: ["food", "street", "eat", "drink", "beverage", "bautura", "restaurant", "snack", "student"],
};

export interface BriefNicheProfile {
  targetNiches: Niche[];
  naiveNiches: Niche[];
  primaryNiche: Niche;
  targetCount: number;
  relevanceByNiche: Record<Niche, number>;
}

export function inferBriefNiches(
  brief: BriefExtracted,
  budgetEur: number,
  maxCreators: number,
): BriefNicheProfile {
  const haystack = [
    brief.brandName,
    brief.industry,
    brief.objective,
    brief.targetAudience,
    ...brief.mandatoryMessages,
  ]
    .join(" ")
    .toLowerCase();

  const forbidden = brief.forbiddenTopics.join(" ").toLowerCase();

  const relevanceByNiche = {} as Record<Niche, number>;
  for (const niche of NICHES) {
    let hits = 0;
    for (const kw of NICHE_KEYWORDS[niche]) {
      if (haystack.includes(kw)) hits += 1;
      if (forbidden.includes(kw) && !haystack.includes(kw)) hits -= 0.5;
    }
    relevanceByNiche[niche] = Math.max(0.2, 1 + hits * 0.25);
  }

  if (
    haystack.includes("beverage") ||
    haystack.includes("energy drink") ||
    haystack.includes("energizant") ||
    haystack.includes("voltz")
  ) {
    return {
      targetNiches: ["music", "gaming_tech", "fitness_sports", "food_street"],
      naiveNiches: ["music", "comedy"],
      primaryNiche: "music",
      targetCount: Math.min(maxCreators, 4),
      relevanceByNiche,
    };
  }

  if (
    haystack.includes("beauty") ||
    haystack.includes("skincare") ||
    haystack.includes("serum") ||
    haystack.includes("lumina")
  ) {
    return {
      targetNiches: ["beauty_lifestyle", "fitness_sports", "comedy", "food_street"],
      naiveNiches: ["beauty_lifestyle", "comedy"],
      primaryNiche: "beauty_lifestyle",
      targetCount: budgetEur < 10_500 ? Math.min(maxCreators, 3) : Math.min(maxCreators, 4),
      relevanceByNiche,
    };
  }

  const ranked = [...NICHES].sort((a, b) => relevanceByNiche[b] - relevanceByNiche[a]);
  return {
    targetNiches: ranked.slice(0, Math.min(6, Math.max(4, maxCreators))),
    naiveNiches: ["music", "comedy"],
    primaryNiche: ranked[0],
    targetCount: Math.min(maxCreators, 4),
    relevanceByNiche,
  };
}

const byFollowersDesc = (a: CreatorProfile, b: CreatorProfile) =>
  b.followers - a.followers || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const byRateAsc = (a: CreatorProfile, b: CreatorProfile) =>
  a.rateEur - b.rateEur || b.followers - a.followers || (a.id < b.id ? -1 : 1);

function pickOnePerNiche(
  pool: readonly CreatorProfile[],
  niches: readonly Niche[],
  budgetEur: number,
  overlapOf: OverlapOf,
): CreatorProfile[] | null {
  const groups = niches.map((n) =>
    pool
      .filter((c) => c.niche === n)
      .sort(byFollowersDesc)
      .slice(0, 8),
  );
  if (groups.some((g) => g.length === 0)) return null;

  let best: { mix: CreatorProfile[]; unique: number; cost: number } | null = null;
  const walk = (depth: number, mix: CreatorProfile[], cost: number) => {
    if (cost > budgetEur) return;
    if (depth === groups.length) {
      const unique = computeMixMetrics(mix, overlapOf).uniqueReach;
      if (!best || unique > best.unique || (unique === best.unique && cost < best.cost)) {
        best = { mix: [...mix], unique, cost };
      }
      return;
    }
    for (const c of groups[depth]) {
      walk(depth + 1, [...mix, c], cost + c.rateEur);
    }
  };
  walk(0, [], 0);
  return (best as { mix: CreatorProfile[] } | null)?.mix ?? null;
}

function selectNaiveMix(
  agencyCreators: readonly CreatorProfile[],
  profile: BriefNicheProfile,
  budgetEur: number,
  targetCount: number,
): CreatorProfile[] {
  const chosen: CreatorProfile[] = [];
  const chosenIds = new Set<string>();
  let spent = 0;

  if (profile.primaryNiche === "beauty_lifestyle") {
    const primary = agencyCreators
      .filter((c) => c.niche === profile.primaryNiche)
      .sort(byFollowersDesc);
    for (const c of primary) {
      if (chosen.length >= targetCount) break;
      if (spent + c.rateEur <= budgetEur) {
        chosen.push(c);
        chosenIds.add(c.id);
        spent += c.rateEur;
      }
    }
    const perSlotCap = budgetEur / Math.max(1, targetCount);
    const secondary = agencyCreators
      .filter((c) => !chosenIds.has(c.id) && profile.naiveNiches.includes(c.niche) && c.rateEur <= perSlotCap)
      .sort(byFollowersDesc);
    for (const c of secondary) {
      if (chosen.length >= targetCount) break;
      if (spent + c.rateEur <= budgetEur) {
        chosen.push(c);
        chosenIds.add(c.id);
        spent += c.rateEur;
      }
    }
  }

  const naivePool = agencyCreators
    .filter((c) => !chosenIds.has(c.id) && profile.naiveNiches.includes(c.niche))
    .sort(byFollowersDesc);
  for (const c of naivePool) {
    if (chosen.length >= targetCount) break;
    if (spent + c.rateEur <= budgetEur) {
      chosen.push(c);
      chosenIds.add(c.id);
      spent += c.rateEur;
    }
  }

  if (chosen.length === 0) {
    const affordable = agencyCreators
      .filter((c) => c.rateEur <= budgetEur)
      .sort(byFollowersDesc);
    if (affordable.length > 0) {
      chosen.push(affordable[0]);
    } else if (agencyCreators.length > 0) {
      chosen.push([...agencyCreators].sort(byRateAsc)[0]);
    }
  }

  return chosen;
}

function solveSubmodularGreedy(
  candidates: readonly CreatorProfile[],
  initialMix: readonly CreatorProfile[],
  budgetEur: number,
  maxCount: number,
  overlapOf: OverlapOf,
  relevanceByNiche: Record<Niche, number>,
  semanticBoost: ReadonlyMap<string, number>,
): CreatorProfile[] {
  const chosen = [...initialMix];
  const chosenIds = new Set(chosen.map((c) => c.id));
  const usedNiches = new Set(chosen.map((c) => c.niche));
  let spent = chosen.reduce((s, c) => s + c.rateEur, 0);

  while (chosen.length < maxCount) {
    const currentUnique = computeMixMetrics(chosen, overlapOf).uniqueReach;
    let bestCandidate: CreatorProfile | null = null;
    let bestScore = -1;

    for (const c of candidates) {
      if (chosenIds.has(c.id)) continue;
      if (spent + c.rateEur > budgetEur) continue;

      const nextUnique = computeMixMetrics([...chosen, c], overlapOf).uniqueReach;
      const marginalGain = Math.max(0, nextUnique - currentUnique);
      const nicheNovelty = usedNiches.has(c.niche) ? 0.45 : 1.0;
      const safetyWeight = 0.7 + 0.3 * (Math.max(0, c.brandSafetyScore) / 100);
      const simBoost = 1 + 0.25 * (semanticBoost.get(c.id) ?? 0);
      const rel = (relevanceByNiche[c.niche] ?? 1) * nicheNovelty * safetyWeight * simBoost;
      const score = (marginalGain * rel) / Math.max(1, c.rateEur);

      if (
        score > bestScore ||
        (score === bestScore && bestCandidate && c.id < bestCandidate.id)
      ) {
        bestScore = score;
        bestCandidate = c;
      }
    }

    if (!bestCandidate) break;
    chosen.push(bestCandidate);
    chosenIds.add(bestCandidate.id);
    usedNiches.add(bestCandidate.niche);
    spent += bestCandidate.rateEur;
  }

  if (initialMix.length === 0) {
    const currentUnique = computeMixMetrics(chosen, overlapOf).uniqueReach;
    const singleBest = candidates
      .filter((c) => c.rateEur <= budgetEur)
      .sort(byFollowersDesc)[0];
    if (singleBest && singleBest.followers > currentUnique) {
      return [singleBest];
    }
  }

  return chosen;
}

export interface OptimizeMixParams {
  agencyId: string;
  brief: BriefExtracted;
  budgetEur: number;
  maxCreators?: number;
  creators: readonly CreatorProfile[];
  overlaps: readonly OverlapInput[];
  semanticScores?: ReadonlyMap<string, number>;
}

export interface OptimizeMixResult {
  graph: OverlapGraphData;
  optimizedCreators: CreatorProfile[];
  naiveCreators: CreatorProfile[];
  overlapOf: OverlapOf;
}

export function optimizeCreatorMix(params: OptimizeMixParams): OptimizeMixResult {
  const {
    agencyId,
    brief,
    budgetEur: rawBudget,
    maxCreators: rawMaxCreators = 4,
    creators,
    overlaps,
    semanticScores = new Map<string, number>(),
  } = params;

  const budgetEur = Math.max(1, Number.isFinite(rawBudget) ? rawBudget : 1);
  const maxCreators = Math.max(1, Math.min(8, Math.round(rawMaxCreators)));

  const agencyCreators = creators.filter((c) => c.agencyId === agencyId);
  const { overlapOf, normalizedEdges } = buildOverlapLookup(overlaps, agencyCreators);

  if (agencyCreators.length === 0) {
    const emptyMix = computeMixMetrics([], overlapOf);
    const emptyGraph: OverlapGraphData = {
      nodes: [],
      edges: [],
      naiveMix: emptyMix,
      optimizedMix: emptyMix,
      savingsPct: 0,
    };
    return { graph: emptyGraph, optimizedCreators: [], naiveCreators: [], overlapOf };
  }

  const profile = inferBriefNiches(brief, budgetEur, maxCreators);
  const activeNiches = profile.targetNiches.slice(0, Math.min(profile.targetCount, profile.targetNiches.length));

  const naiveCreators = selectNaiveMix(agencyCreators, profile, budgetEur, profile.targetCount);

  let optimizedCreators: CreatorProfile[] | null = null;
  if (activeNiches.length >= 4) {
    const feeCap = budgetEur / activeNiches.length;
    optimizedCreators = pickOnePerNiche(
      agencyCreators.filter((c) => c.rateEur <= feeCap),
      activeNiches,
      budgetEur,
      overlapOf,
    );
  }
  if (!optimizedCreators) {
    optimizedCreators = pickOnePerNiche(agencyCreators, activeNiches, budgetEur, overlapOf);
  }

  if (!optimizedCreators) {
    optimizedCreators = solveSubmodularGreedy(
      agencyCreators,
      [],
      budgetEur,
      maxCreators,
      overlapOf,
      profile.relevanceByNiche,
      semanticScores,
    );
  } else if (maxCreators > optimizedCreators.length) {
    optimizedCreators = solveSubmodularGreedy(
      agencyCreators,
      optimizedCreators,
      budgetEur,
      maxCreators,
      overlapOf,
      profile.relevanceByNiche,
      semanticScores,
    );
  }

  if (optimizedCreators.length === 0) {
    optimizedCreators = [[...agencyCreators].sort(byRateAsc)[0]];
  }

  const naiveIds = new Set(naiveCreators.map((c) => c.id));
  const optimizedIds = new Set(optimizedCreators.map((c) => c.id));

  const candidatePriority = [...agencyCreators].sort((a, b) => {
    const simDiff = (semanticScores.get(b.id) ?? 0) - (semanticScores.get(a.id) ?? 0);
    if (Math.abs(simDiff) > 0.05) return simDiff;
    return b.followers - a.followers;
  });

  const graphCreatorMap = new Map<string, CreatorProfile>();
  for (const c of optimizedCreators) graphCreatorMap.set(c.id, c);
  for (const c of naiveCreators) graphCreatorMap.set(c.id, c);
  for (const c of candidatePriority) {
    if (graphCreatorMap.size >= 10) break;
    graphCreatorMap.set(c.id, c);
  }

  const graphCreators = Array.from(graphCreatorMap.values());
  const graphIdSet = new Set(graphCreators.map((c) => c.id));

  const nodes: GraphNode[] = graphCreators.map((c) => ({
    id: c.id,
    label: c.handle,
    niche: c.niche,
    followers: c.followers,
    rateEur: c.rateEur,
    selectedNaive: naiveIds.has(c.id),
    selectedOptimized: optimizedIds.has(c.id),
  }));

  let edges: GraphEdge[];
  if (normalizedEdges.length > 0) {
    edges = normalizedEdges.filter((e) => graphIdSet.has(e.source) && graphIdSet.has(e.target));
  } else {
    edges = [];
    for (let i = 0; i < graphCreators.length; i++) {
      for (let j = i + 1; j < graphCreators.length; j++) {
        const a = graphCreators[i];
        const b = graphCreators[j];
        const [source, target] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
        const overlapPct = overlapOf(source, target);
        if (overlapPct > 0) {
          edges.push({ id: `${source}-${target}`, source, target, overlapPct });
        }
      }
    }
  }

  const naiveMix = computeMixMetrics(naiveCreators, overlapOf);
  const optimizedMix = computeMixMetrics(optimizedCreators, overlapOf);
  const savingsPct =
    naiveMix.uniqueReach > 0
      ? round4(optimizedMix.uniqueReach / naiveMix.uniqueReach - 1)
      : 0;

  const graph = OverlapGraphDataSchema.parse({
    nodes,
    edges,
    naiveMix,
    optimizedMix,
    savingsPct,
  });

  return { graph, optimizedCreators, naiveCreators, overlapOf };
}

export function mixForBrandChoice(
  campaign: Pick<CampaignDetail, "creators" | "matchSummary"> & { agencyId?: string },
): MixMetrics {
  const nodeById = new Map<string, GraphNode>(
    (campaign.matchSummary?.nodes ?? []).map((n) => [n.id, n]),
  );

  const selectedCreators: CreatorProfile[] = campaign.creators
    .filter((cc) => cc.brandStatus !== "rejected")
    .map((cc) => {
      if (cc.creator) {
        return {
          ...cc.creator,
          rateEur:
            Number.isFinite(cc.allocatedFeeEur) && cc.allocatedFeeEur >= 0
              ? cc.allocatedFeeEur
              : cc.creator.rateEur,
        };
      }
      const node = nodeById.get(cc.creatorId);
      const followers = node?.followers ?? Math.max(0, cc.uniqueReachEst);
      return {
        id: cc.creatorId,
        agencyId: campaign.agencyId ?? "",
        handle: node?.label ?? cc.creatorId,
        fullName: node?.label ?? cc.creatorId,
        niche: node?.niche ?? "music",
        tone: "",
        followers,
        avgViews: Math.round(followers * 0.25),
        engagementRate: 0,
        rateEur:
          Number.isFinite(cc.allocatedFeeEur) && cc.allocatedFeeEur >= 0
            ? cc.allocatedFeeEur
            : (node?.rateEur ?? 0),
        audienceClusters: [],
        brandSafetyScore: 100,
      };
    });

  const { overlapOf } = buildOverlapLookup(
    campaign.matchSummary?.edges ?? [],
    selectedCreators,
  );
  return computeMixMetrics(selectedCreators, overlapOf);
}
