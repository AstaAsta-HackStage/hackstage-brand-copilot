import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getConceptsModelChain,
  getGeminiClient,
  getSupabaseReadClient,
  getSupabaseWriteClient,
} from "@/lib/ai/client";
import {
  buildDeterministicConceptsForCreator,
  getFallbackConcepts,
} from "@/lib/ai/fallback";
import {
  agencyMatchCache,
  computeCreatorUniqueReach,
  embedBriefCached,
  optimizeCreatorMix,
  type OverlapOf,
} from "@/lib/ai/optimizer";
import {
  GeneratedCreatorConceptsSchema,
  MatchRouteInputSchema,
  isP3DemoSafe,
  isValidUuid,
  logP3,
  withTimeout,
} from "@/lib/ai/schemas";
import { MOCK_CREATORS, MOCK_OVERLAPS } from "@/lib/mock-data";
import {
  CREATOR_SELECT,
  toCreatorProfile,
  toGraphEdge,
  type CreatorOverlapRow,
  type CreatorRow,
} from "@/lib/supabase/mappers";
import { resolveAgencyId } from "@/lib/supabase/tenant";
import {
  AI_LABEL,
  TikTokConceptSchema,
  type BriefExtracted,
  type CreatorProfile,
  type GraphEdge,
  type MatchResponse,
  type OverlapGraphData,
  type ResponseMeta,
  type TikTokConcept,
} from "@/types/schema";

export const maxDuration = 60;

async function loadAgencyPool(agencyId: string): Promise<{
  creators: CreatorProfile[];
  overlaps: GraphEdge[];
  hasEmbeddings: boolean;
  fromDb: boolean;
}> {
  const cached = agencyMatchCache.get(agencyId);
  if (cached) {
    return { ...cached, fromDb: true };
  }

  const db = getSupabaseReadClient();
  if (db) {
    try {
      const [creatorsRes, overlapsRes, embeddedProbeRes] = await Promise.all([
        db.from("creators").select(CREATOR_SELECT).eq("agency_id", agencyId),
        db
          .from("creator_overlaps")
          .select("agency_id, creator_a_id, creator_b_id, overlap_pct")
          .eq("agency_id", agencyId),
        db
          .from("creators")
          .select("id")
          .eq("agency_id", agencyId)
          .not("embedding", "is", null)
          .limit(1),
      ]);

      if (!creatorsRes.error && creatorsRes.data && creatorsRes.data.length > 0) {
        const creators = (creatorsRes.data as unknown as CreatorRow[]).map(toCreatorProfile);
        const overlaps =
          !overlapsRes.error && overlapsRes.data
            ? (overlapsRes.data as unknown as CreatorOverlapRow[]).map(toGraphEdge)
            : [];
        const hasEmbeddings =
          !embeddedProbeRes.error && (embeddedProbeRes.data?.length ?? 0) > 0;

        agencyMatchCache.set(agencyId, { creators, overlaps, hasEmbeddings });
        return { creators, overlaps, hasEmbeddings, fromDb: true };
      }
    } catch {
    }
  }

  const mockCreators = MOCK_CREATORS.filter((c) => c.agencyId === agencyId);
  const mockIds = new Set(mockCreators.map((c) => c.id));
  const mockOverlaps = MOCK_OVERLAPS.filter(
    (e) => mockIds.has(e.source) && mockIds.has(e.target),
  );
  return {
    creators: mockCreators,
    overlaps: mockOverlaps,
    hasEmbeddings: false,
    fromDb: false,
  };
}

async function fetchSemanticScores(
  agencyId: string,
  brief: BriefExtracted,
  budgetEur: number,
  hasEmbeddings: boolean,
): Promise<Map<string, number>> {
  const scores = new Map<string, number>();
  if (!hasEmbeddings) return scores;

  const gemini = getGeminiClient();
  const db = getSupabaseReadClient();
  if (!gemini || !db) return scores;

  try {
    const queryVector = await withTimeout(
      embedBriefCached(brief, gemini),
      6_000,
      "gemini-embedding-001",
    );
    if (!queryVector) return scores;

    const vectorLiteral = `[${queryVector.map((v) => Number(v.toFixed(8))).join(",")}]`;
    const { data, error } = await db.rpc("match_creators", {
      p_agency_id: agencyId,
      p_query_embedding: vectorLiteral,
      p_match_count: 20,
      p_max_rate: budgetEur,
    });
    if (!error && Array.isArray(data)) {
      for (const row of data as { id?: string; similarity?: number }[]) {
        if (row.id && typeof row.similarity === "number" && Number.isFinite(row.similarity)) {
          scores.set(row.id, row.similarity);
        }
      }
    }
  } catch {
  }
  return scores;
}

async function generateConceptsWithGemini(
  creators: readonly CreatorProfile[],
  brief: BriefExtracted,
): Promise<TikTokConcept[] | null> {
  const gemini = getGeminiClient();
  if (!gemini || creators.length === 0) return null;

  const prompt = [
    "Ești un director creativ de top pentru TikTok/Reels în România.",
    `Brand: ${brief.brandName} (${brief.industry}).`,
    `Obiectiv: ${brief.objective}`,
    `Public țintă: ${brief.targetAudience}`,
    `Mesaje obligatorii: ${brief.mandatoryMessages.join(" | ")}`,
    `Subiecte interzise: ${brief.forbiddenTopics.join(" | ")}`,
    "Generează CÂTE EXACT 3 concepte scurte TikTok/Reels în limba română (cu slang Gen-Z natural acolo unde se potrivește) pentru FIECARE creator de mai jos, folosind exact creatorId-ul dat:",
    JSON.stringify(
      creators.map((c) => ({
        creatorId: c.id,
        handle: c.handle,
        niche: c.niche,
        tone: c.tone,
        bioSummary: c.bioSummary ?? "",
      })),
    ),
    "Reguli stricte: hook0to3s captivant în primele 3 secunde; 3-5 scriptBeats cu câmpurile sec, action, voiceover (voiceover scurt și natural pentru TTS); cta care include obligatoriu '#ad #parteneriat'; zero mențiuni ale brandurilor concurente.",
  ].join("\n");

  const responseJsonSchema = z.toJSONSchema(GeneratedCreatorConceptsSchema);
  const validCreatorIds = new Set(creators.map((c) => c.id));
  const safeBrandSlug = brief.brandName.replace(/[^a-zA-Z0-9]/g, "");
  const brandTag = safeBrandSlug ? `#${safeBrandSlug}` : "#Brand";

  for (const model of getConceptsModelChain()) {
    try {
      const response = await withTimeout(
        gemini.models.generateContent({
          model,
          contents: prompt,
          config: {
            temperature: 0.4,
            responseMimeType: "application/json",
            responseJsonSchema,
          },
        }),
        14_000,
        `gemini-match-concepts-${model}`,
      );

      if (!response.text) continue;
      const parsed = GeneratedCreatorConceptsSchema.safeParse(JSON.parse(response.text));
      if (!parsed.success) continue;

      const byCreator = new Map<string, TikTokConcept[]>();
      let idx = 1;
      for (const item of parsed.data.concepts) {
        if (!validCreatorIds.has(item.creatorId)) continue;
        const list = byCreator.get(item.creatorId) ?? [];
        if (list.length >= 3) continue;

        const cta =
          /#ad\b/i.test(item.cta) && /#parteneriat\b/i.test(item.cta)
            ? item.cta
            : `${item.cta.trim()} ${brandTag} #ad #parteneriat`.trim();

        const candidate = TikTokConceptSchema.safeParse({
          id: `ai-${item.creatorId.slice(-4)}-${idx++}`,
          creatorId: item.creatorId,
          title: item.title,
          hook0to3s: item.hook0to3s,
          scriptBeats: item.scriptBeats,
          cta,
          aiLabel: AI_LABEL,
        });
        if (candidate.success) {
          list.push(candidate.data);
          byCreator.set(item.creatorId, list);
        }
      }

      const totalAi = Array.from(byCreator.values()).reduce((sum, arr) => sum + arr.length, 0);
      if (totalAi === 0) continue;

      return creators.flatMap((creator) => {
        const existing = byCreator.get(creator.id) ?? [];
        return buildDeterministicConceptsForCreator(creator, brief, existing);
      });
    } catch {
    }
  }

  return null;
}

async function persistMatchData(params: {
  campaignId: string;
  agencyId: string;
  budgetEur: number;
  graph: OverlapGraphData;
  optimizedCreators: readonly CreatorProfile[];
  overlapOf: OverlapOf;
  concepts: readonly TikTokConcept[];
}): Promise<boolean> {
  const db = getSupabaseWriteClient();
  if (!db) return false;

  const {
    campaignId,
    agencyId,
    budgetEur,
    graph,
    optimizedCreators,
    overlapOf,
    concepts,
  } = params;

  try {
    const { data: updatedCampaign, error: updateError } = await db
      .from("campaigns")
      .update({
        budget_eur: budgetEur,
        match_summary_json: graph,
      })
      .eq("id", campaignId)
      .eq("agency_id", agencyId)
      .select("id")
      .maybeSingle();

    if (updateError || !updatedCampaign) {
      return false;
    }

    const { data: existingRows } = await db
      .from("campaign_creators")
      .select("creator_id, offer_status, concepts_json")
      .eq("campaign_id", campaignId);

    const existingByCreator = new Map<
      string,
      { offerStatus: string; conceptsJson: unknown }
    >();
    for (const row of (existingRows ?? []) as {
      creator_id: string;
      offer_status: string;
      concepts_json: unknown;
    }[]) {
      existingByCreator.set(row.creator_id, {
        offerStatus: row.offer_status,
        conceptsJson: row.concepts_json,
      });
    }

    const selectedIds = new Set(optimizedCreators.map((c) => c.id));
    const staleIds = Array.from(existingByCreator.keys()).filter((id) => !selectedIds.has(id));
    if (staleIds.length > 0) {
      await db
        .from("campaign_creators")
        .delete()
        .eq("campaign_id", campaignId)
        .in("creator_id", staleIds);
    }

    const conceptsByCreator = new Map<string, TikTokConcept[]>();
    for (const c of concepts) {
      const list = conceptsByCreator.get(c.creatorId) ?? [];
      list.push(c);
      conceptsByCreator.set(c.creatorId, list);
    }

    const rowsToUpsert = optimizedCreators.map((creator) => {
      const prev = existingByCreator.get(creator.id);
      const nextConcepts = conceptsByCreator.get(creator.id);
      const conceptsJson =
        nextConcepts && nextConcepts.length > 0
          ? nextConcepts
          : Array.isArray(prev?.conceptsJson)
            ? prev.conceptsJson
            : [];

      return {
        campaign_id: campaignId,
        creator_id: creator.id,
        allocated_fee_eur: creator.rateEur,
        unique_reach_est: computeCreatorUniqueReach(creator.id, optimizedCreators, overlapOf),
        concepts_json: conceptsJson,
        offer_status: prev?.offerStatus ?? "pending",
      };
    });

    if (rowsToUpsert.length > 0) {
      const { error: upsertError } = await db
        .from("campaign_creators")
        .upsert(rowsToUpsert, { onConflict: "campaign_id,creator_id" });
      if (upsertError) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = MatchRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid match request payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const agencyId = resolveAgencyId(input.agencyId);
  const demoSafe = isP3DemoSafe(req);

  const pool = await loadAgencyPool(agencyId);
  const semanticScores =
    !demoSafe && input.includeConcepts && pool.hasEmbeddings
      ? await fetchSemanticScores(agencyId, input.brief, input.budgetEur, pool.hasEmbeddings)
      : new Map<string, number>();

  const { graph, optimizedCreators, overlapOf } = optimizeCreatorMix({
    agencyId,
    brief: input.brief,
    budgetEur: input.budgetEur,
    maxCreators: input.maxCreators,
    creators: pool.creators,
    overlaps: pool.overlaps,
    semanticScores,
  });

  let concepts: TikTokConcept[] = [];
  let source: ResponseMeta["source"] = pool.fromDb ? "live" : "mock";

  if (input.includeConcepts) {
    if (demoSafe || !getGeminiClient()) {
      concepts = getFallbackConcepts(optimizedCreators, input.brief);
      source = "cache";
    } else {
      try {
        const aiConcepts = await generateConceptsWithGemini(optimizedCreators, input.brief);
        if (aiConcepts && aiConcepts.length > 0) {
          concepts = aiConcepts;
          source = pool.fromDb ? "live" : "mock";
        } else {
          concepts = getFallbackConcepts(optimizedCreators, input.brief);
          source = "cache";
        }
      } catch {
        concepts = getFallbackConcepts(optimizedCreators, input.brief);
        source = "cache";
      }
    }
  } else if (demoSafe) {
    source = "cache";
  }

  let persisted = false;
  const shouldPersist = input.persist ?? input.includeConcepts;
  if (shouldPersist && isValidUuid(input.campaignId)) {
    persisted = await persistMatchData({
      campaignId: input.campaignId,
      agencyId,
      budgetEur: input.budgetEur,
      graph,
      optimizedCreators,
      overlapOf,
      concepts,
    });
  }

  const ms = Date.now() - startedAt;
  logP3("match", {
    campaignId: input.campaignId ?? "none",
    agencyId,
    includeConcepts: input.includeConcepts,
    persisted,
    durationMs: ms,
    mode: source,
    selected: optimizedCreators.length,
    status: 200,
  });

  const payload: MatchResponse = {
    graph,
    concepts,
    meta: { source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
