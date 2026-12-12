import { createHash } from "node:crypto";
import { after, NextResponse } from "next/server";
import { ThinkingLevel, type ThinkingConfig } from "@google/genai";
import { z } from "zod";
import { resolveCreatorGender, synthesizeAndCacheVoiceover } from "@/lib/ai/cache";
import {
  getConceptsModelChain,
  getElevenLabsClient,
  getGeminiClient,
  getSupabaseReadClient,
  getSupabaseWriteClient,
} from "@/lib/ai/client";
import { generateAndCacheConceptImage } from "@/lib/ai/concept-image";
import {
  buildDeterministicConceptsForCreator,
  getFallbackConcepts,
} from "@/lib/ai/fallback";
import {
  SimpleLruCache,
  agencyMatchCache,
  computeCreatorUniqueReach,
  embedBriefCached,
  optimizeCreatorMix,
  type OverlapOf,
} from "@/lib/ai/optimizer";
import {
  GeneratedCreatorConceptsSchema,
  MatchRouteInputSchema,
  acquireLiveAiSlot,
  checkLiveAiLimit,
  isP3DemoSafe,
  isValidUuid,
  logP3,
  readCookieFromRequest,
  withTimeout,
} from "@/lib/ai/schemas";
import { buildConceptVoiceoverText } from "@/lib/ai/speech";
import { getSessionUser, requireAgencyAccess } from "@/lib/auth";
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

const conceptsLruCache = new SimpleLruCache<string, TikTokConcept[]>(32, 60 * 60 * 1000);

function buildConceptsCacheKey(
  agencyId: string,
  brief: BriefExtracted,
  creators: readonly CreatorProfile[],
): string {
  const creatorIds = creators.map((c) => c.id).sort().join(",");
  return createHash("sha256")
    .update(`${agencyId}|${brief.brandName}|${brief.objective}|${creatorIds}`)
    .digest("hex")
    .slice(0, 24);
}

function buildConceptThinkingConfig(model: string): ThinkingConfig | undefined {
  if (model.includes("gemini-4")) {
    return { thinkingLevel: ThinkingLevel.MEDIUM };
  }
  return undefined;
}

function getConceptsTimeoutMs(model: string): number {
  if (model.includes("neon")) return 28_000;
  if (model.includes("hydrogen")) return 30_000;
  return 12_000;
}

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

async function generateCreatorConceptsWithModel(params: {
  model: string;
  creator: CreatorProfile;
  brief: BriefExtracted;
  responseJsonSchema: Record<string, unknown>;
}): Promise<TikTokConcept[]> {
  const gemini = getGeminiClient();
  if (!gemini) return [];

  const { model, creator, brief, responseJsonSchema } = params;
  const creatorGender = resolveCreatorGender({
    creatorId: creator.id,
    creatorName: creator.fullName,
  });
  const prompt = [
    "Ești un director creativ de top pentru TikTok/Reels în România.",
    `Brand: ${brief.brandName} (${brief.industry}).`,
    `Obiectiv: ${brief.objective}`,
    `Public țintă: ${brief.targetAudience}`,
    `Mesaje obligatorii: ${brief.mandatoryMessages.join(" | ")}`,
    `Subiecte interzise: ${brief.forbiddenTopics.join(" | ")}`,
    `Creator: ${JSON.stringify({
      creatorId: creator.id,
      fullName: creator.fullName,
      gen: creatorGender === "female" ? "feminin" : "masculin",
      handle: creator.handle,
      niche: creator.niche,
      tone: creator.tone,
      bioSummary: creator.bioSummary ?? "",
    })}`,
    "Generează EXACT 3 concepte scurte TikTok/Reels în limba română vorbită natural, exact cum vorbește un creator real în fața camerei, cu acord gramatical corect pentru genul creatorului.",
    "Reguli stricte de scriere umană & audio TTS: hook0to3s trebuie să fie natural și direct; 3-4 scriptBeats cu sec, action, voiceover; NU repeta hook0to3s în scriptBeats[0].voiceover (continuă ideea firesc, ca să nu se dubleze când citește vocea TTS); scrie voiceover-ul fluid fără linii lungi (—/–), fără hashtaguri în voiceover, fără simboluri de tipul 'POV:', '18+', 'Watch this', 'Gg', fără clișee AI ('Momentul adevărului', 'Misiune îndeplinită'), fără contraste artificiale 'nu X, ci Y' și fără enumerări forțate de 3 elemente; păstrează '#ad #parteneriat' strict în cta și în action; zero mențiuni ale brandurilor concurente.",
  ].join("\n");

  const timeoutMs = getConceptsTimeoutMs(model);
  const response = await withTimeout(
    gemini.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.4,
        thinkingConfig: buildConceptThinkingConfig(model),
        responseMimeType: "application/json",
        responseJsonSchema,
        abortSignal: AbortSignal.timeout(timeoutMs),
      },
    }),
    timeoutMs,
    `gemini-match-concepts-${model}-${creator.id.slice(-4)}`,
  );

  if (!response.text) return [];
  const parsed = GeneratedCreatorConceptsSchema.safeParse(JSON.parse(response.text));
  if (!parsed.success) return [];

  const safeBrandSlug = brief.brandName.replace(/[^a-zA-Z0-9]/g, "");
  const brandTag = safeBrandSlug ? `#${safeBrandSlug}` : "#Brand";

  const out: TikTokConcept[] = [];
  let idx = 1;
  for (const item of parsed.data.concepts) {
    if (out.length >= 3) break;
    const cta =
      /#ad\b/i.test(item.cta) && /#parteneriat\b/i.test(item.cta)
        ? item.cta
        : `${item.cta.trim()} ${brandTag} #ad #parteneriat`.trim();

    const candidate = TikTokConceptSchema.safeParse({
      id: `ai-${creator.id.slice(-4)}-${idx++}`,
      creatorId: creator.id,
      title: item.title,
      hook0to3s: item.hook0to3s,
      scriptBeats: item.scriptBeats,
      cta,
      aiLabel: AI_LABEL,
    });
    if (candidate.success) {
      out.push(candidate.data);
    }
  }
  return out;
}

async function generateConceptsWithGemini(
  creators: readonly CreatorProfile[],
  brief: BriefExtracted,
): Promise<{ concepts: TikTokConcept[]; model: string } | null> {
  const gemini = getGeminiClient();
  if (!gemini || creators.length === 0) return null;

  const responseJsonSchema = z.toJSONSchema(GeneratedCreatorConceptsSchema) as Record<
    string,
    unknown
  >;

  for (const model of getConceptsModelChain()) {
    const settled = await Promise.allSettled(
      creators.map((creator) =>
        generateCreatorConceptsWithModel({
          model,
          creator,
          brief,
          responseJsonSchema,
        }),
      ),
    );

    const byCreator = new Map<string, TikTokConcept[]>();
    let aiCount = 0;
    for (let i = 0; i < creators.length; i++) {
      const res = settled[i];
      if (res.status === "fulfilled" && res.value.length > 0) {
        byCreator.set(creators[i].id, res.value);
        aiCount += res.value.length;
      }
    }

    if (aiCount === 0) continue;

    const concepts = creators.flatMap((creator) => {
      const existing = byCreator.get(creator.id) ?? [];
      return buildDeterministicConceptsForCreator(creator, brief, existing);
    });
    return { concepts, model };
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
      const prevMediaByConceptId = new Map<
        string,
        { audioUrl?: string; imageUrl?: string }
      >();
      if (Array.isArray(prev?.conceptsJson)) {
        for (const item of prev.conceptsJson) {
          if (item && typeof item === "object" && "id" in item) {
            const record = item as { id?: unknown; audioUrl?: unknown; imageUrl?: unknown };
            if (typeof record.id !== "string") continue;
            const audioUrl =
              typeof record.audioUrl === "string" && record.audioUrl.trim().length > 0
                ? record.audioUrl
                : undefined;
            const imageUrl =
              typeof record.imageUrl === "string" && record.imageUrl.trim().length > 0
                ? record.imageUrl
                : undefined;
            if (audioUrl || imageUrl) {
              prevMediaByConceptId.set(record.id, { audioUrl, imageUrl });
            }
          }
        }
      }
      const nextConcepts = conceptsByCreator.get(creator.id);
      const mergedConcepts = nextConcepts?.map((c) => {
        const prevMedia = prevMediaByConceptId.get(c.id);
        const existingAudio =
          (c.audioUrl && c.audioUrl.trim().length > 0 ? c.audioUrl : undefined) ??
          prevMedia?.audioUrl;
        const existingImage =
          (c.imageUrl && c.imageUrl.trim().length > 0 ? c.imageUrl : undefined) ??
          prevMedia?.imageUrl;
        return {
          ...c,
          ...(existingAudio ? { audioUrl: existingAudio } : {}),
          ...(existingImage ? { imageUrl: existingImage } : {}),
        };
      });
      const conceptsJson =
        mergedConcepts && mergedConcepts.length > 0
          ? mergedConcepts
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

async function runWithConcurrency<T>(
  tasks: readonly (() => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const index = cursor++;
      results[index] = await tasks[index]();
    }
  }

  const workers = Array.from(
    { length: Math.min(Math.max(1, limit), tasks.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Intră în cont ca să faci asta." },
      { status: 401 },
    );
  }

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
  const effectiveBudgetEur = input.budgetEur > 0 ? input.budgetEur : 10_000;
  const agencyId = input.agencyId
    ? resolveAgencyId(input.agencyId)
    : (sessionUser.agencyId ??
      resolveAgencyId(readCookieFromRequest(req, "hs_agency")));
  const denied = await requireAgencyAccess(agencyId);
  if (denied) return denied;

  if (isValidUuid(input.campaignId)) {
    const db = getSupabaseReadClient();
    if (db) {
      const { data: campRow, error: campError } = await db
        .from("campaigns")
        .select("agency_id")
        .eq("id", input.campaignId)
        .maybeSingle();
      if (campError || !campRow) {
        return NextResponse.json(
          { error: "Campania nu există." },
          { status: 404 },
        );
      }
      if (campRow.agency_id !== agencyId) {
        return NextResponse.json(
          { error: "Contul tău nu are acces aici." },
          { status: 403 },
        );
      }
    }
  }

  const demoSafe = isP3DemoSafe(req);

  const pool = await loadAgencyPool(agencyId);
  const semanticScores =
    !demoSafe && input.includeConcepts && pool.hasEmbeddings
      ? await fetchSemanticScores(agencyId, input.brief, effectiveBudgetEur, pool.hasEmbeddings)
      : new Map<string, number>();

  const { graph, optimizedCreators, overlapOf } = optimizeCreatorMix({
    agencyId,
    brief: input.brief,
    budgetEur: effectiveBudgetEur,
    maxCreators: input.maxCreators,
    creators: pool.creators,
    overlaps: pool.overlaps,
    semanticScores,
  });

  let concepts: TikTokConcept[] = [];
  let source: ResponseMeta["source"] = pool.fromDb ? "live" : "mock";
  let usedModel = "none";

  if (input.includeConcepts) {
    const cacheKey = buildConceptsCacheKey(agencyId, input.brief, optimizedCreators);
    if (demoSafe) {
      concepts = getFallbackConcepts(optimizedCreators, input.brief);
      source = "cache";
      usedModel = "fallback";
    } else {
      const cachedConcepts = conceptsLruCache.get(cacheKey);
      if (cachedConcepts) {
        concepts = cachedConcepts;
        source = "cache";
        usedModel = "lru";
      } else if (
        !getGeminiClient() ||
        !checkLiveAiLimit(req, "match", sessionUser.id)
      ) {
        concepts = getFallbackConcepts(optimizedCreators, input.brief);
        source = "cache";
        usedModel = "fallback";
      } else {
        const releaseSlot = acquireLiveAiSlot("match");
        if (!releaseSlot) {
          concepts = getFallbackConcepts(optimizedCreators, input.brief);
          source = "cache";
          usedModel = "fallback";
        } else {
          try {
            const aiResult = await generateConceptsWithGemini(
              optimizedCreators,
              input.brief,
            );
            if (aiResult && aiResult.concepts.length > 0) {
              concepts = aiResult.concepts;
              usedModel = aiResult.model;
              conceptsLruCache.set(cacheKey, concepts);
              source = pool.fromDb ? "live" : "mock";
            } else {
              concepts = getFallbackConcepts(optimizedCreators, input.brief);
              source = "cache";
              usedModel = "fallback";
            }
          } catch {
            concepts = getFallbackConcepts(optimizedCreators, input.brief);
            source = "cache";
            usedModel = "fallback";
          } finally {
            releaseSlot();
          }
        }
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
      budgetEur: effectiveBudgetEur,
      graph,
      optimizedCreators,
      overlapOf,
      concepts,
    });
  }

  if (
    !demoSafe &&
    input.includeConcepts &&
    persisted &&
    isValidUuid(input.campaignId) &&
    optimizedCreators.length > 0
  ) {
    const campaignId = input.campaignId;
    const primaryConcepts = optimizedCreators
      .map((creator) => {
        const primary = concepts.find((c) => c.creatorId === creator.id);
        return primary ? { creator, concept: primary } : null;
      })
      .filter(
        (entry): entry is { creator: CreatorProfile; concept: TikTokConcept } =>
          entry !== null,
      );

    if (primaryConcepts.length > 0) {
      const canPrewarmVoice = Boolean(getElevenLabsClient());
      const canPrewarmImage = Boolean(getGeminiClient());
      const limitReq = new Request(req.url, { headers: new Headers(req.headers) });

      if (canPrewarmVoice || canPrewarmImage) {
        try {
          after(async () => {
            const voiceTasks = canPrewarmVoice
              ? primaryConcepts.map(
                  ({ creator, concept }) =>
                    async () => {
                      const releaseVoice = acquireLiveAiSlot("voiceover");
                      if (!releaseVoice) return null;
                      try {
                        const allowLive = checkLiveAiLimit(
                          limitReq,
                          "voiceover",
                          sessionUser.id,
                        );
                        return await synthesizeAndCacheVoiceover({
                          conceptId: concept.id,
                          text: buildConceptVoiceoverText(concept),
                          campaignId,
                          creatorId: creator.id,
                          creatorName: creator.fullName,
                          niche: creator.niche,
                          industry: input.brief.industry,
                          allowLive,
                        });
                      } finally {
                        releaseVoice();
                      }
                    },
                )
              : [];

            const imageTasks = canPrewarmImage
              ? primaryConcepts.map(
                  ({ creator, concept }) =>
                    async () => {
                      const releaseImage = acquireLiveAiSlot("concept-image");
                      if (!releaseImage) return null;
                      try {
                        const allowLive = checkLiveAiLimit(
                          limitReq,
                          "concept-image",
                          sessionUser.id,
                        );
                        return await generateAndCacheConceptImage({
                          campaignId,
                          creatorId: creator.id,
                          conceptId: concept.id,
                          brief: input.brief,
                          concept: {
                            title: concept.title,
                            hook0to3s: concept.hook0to3s,
                            scriptBeats: concept.scriptBeats,
                          },
                          creator: {
                            id: creator.id,
                            fullName: creator.fullName,
                            handle: creator.handle,
                            niche: creator.niche,
                            tone: creator.tone,
                          },
                          allowLive,
                        });
                      } finally {
                        releaseImage();
                      }
                    },
                )
              : [];

            await Promise.allSettled([
              runWithConcurrency(voiceTasks, 3),
              runWithConcurrency(imageTasks, 4),
            ]);

            logP3("match", {
              campaignId,
              afterPrewarmCount: primaryConcepts.length,
              voice: canPrewarmVoice,
              image: canPrewarmImage,
            });
          });
        } catch {
        }
      }
    }
  }

  const ms = Date.now() - startedAt;
  logP3("match", {
    campaignId: input.campaignId ?? "none",
    agencyId,
    includeConcepts: input.includeConcepts,
    model: usedModel,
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
