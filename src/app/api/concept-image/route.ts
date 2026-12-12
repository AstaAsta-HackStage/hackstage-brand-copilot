import { NextResponse } from "next/server";
import { getSupabaseReadClient } from "@/lib/ai/client";
import {
  generateAndCacheConceptImage,
  type ConceptImageConceptInput,
  type ConceptImageCreatorInput,
} from "@/lib/ai/concept-image";
import {
  ConceptImageRouteInputSchema,
  acquireLiveAiSlot,
  checkLiveAiLimit,
  getOptionalSessionUserId,
  isP3DemoSafe,
  isValidUuid,
  logP3,
} from "@/lib/ai/schemas";
import {
  AI_LABEL,
  BriefExtractedSchema,
  type BriefExtracted,
  type Niche,
  type ResponseMeta,
} from "@/types/schema";

export const maxDuration = 60;

type ConceptImageRouteResult = {
  imageUrl: string;
  cached: boolean;
  aiLabel: typeof AI_LABEL;
  meta: ResponseMeta;
};

async function hydrateContextFromDb(params: {
  campaignId: string;
  creatorId?: string;
  conceptId: string;
}): Promise<{
  brief?: BriefExtracted;
  concept?: ConceptImageConceptInput;
  creator?: ConceptImageCreatorInput;
  resolvedCreatorId?: string;
  existingImageUrl?: string;
}> {
  if (!isValidUuid(params.campaignId)) return {};

  const db = getSupabaseReadClient();
  if (!db) return {};

  try {
    const [campaignRes, ccRes] = await Promise.all([
      db
        .from("campaigns")
        .select("brief_json")
        .eq("id", params.campaignId)
        .maybeSingle(),
      db
        .from("campaign_creators")
        .select("creator_id, concepts_json, creators(id, full_name, handle, niche, tone)")
        .eq("campaign_id", params.campaignId),
    ]);

    let brief: BriefExtracted | undefined;
    if (!campaignRes.error && campaignRes.data?.brief_json) {
      const parsedBrief = BriefExtractedSchema.safeParse(campaignRes.data.brief_json);
      if (parsedBrief.success) {
        brief = parsedBrief.data;
      }
    }

    let concept: ConceptImageConceptInput | undefined;
    let creator: ConceptImageCreatorInput | undefined;
    let resolvedCreatorId = params.creatorId;
    let existingImageUrl: string | undefined;

    if (!ccRes.error && Array.isArray(ccRes.data)) {
      for (const row of ccRes.data as {
        creator_id?: string;
        concepts_json?: unknown;
        creators?: {
          id?: string;
          full_name?: string;
          handle?: string;
          niche?: string;
          tone?: string;
        } | null;
      }[]) {
        const list = Array.isArray(row.concepts_json) ? row.concepts_json : [];
        const matched = list.find(
          (item) =>
            item &&
            typeof item === "object" &&
            "id" in item &&
            (item as { id?: unknown }).id === params.conceptId,
        ) as
          | {
              title?: string;
              hook0to3s?: string;
              scriptBeats?: { action: string; voiceover?: string }[];
              imageUrl?: unknown;
            }
          | undefined;

        if (matched && typeof matched.title === "string") {
          concept = {
            title: matched.title,
            hook0to3s: typeof matched.hook0to3s === "string" ? matched.hook0to3s : undefined,
            scriptBeats: Array.isArray(matched.scriptBeats)
              ? matched.scriptBeats
              : undefined,
          };
          if (typeof matched.imageUrl === "string" && matched.imageUrl.trim().length > 0) {
            existingImageUrl = matched.imageUrl.trim();
          }
          if (row.creator_id) {
            resolvedCreatorId = row.creator_id;
          }
          if (row.creators) {
            creator = {
              id: row.creators.id,
              fullName: row.creators.full_name,
              handle: row.creators.handle,
              niche: row.creators.niche as Niche | undefined,
              tone: row.creators.tone,
            };
          }
          break;
        }

        if (!creator && params.creatorId && row.creator_id === params.creatorId && row.creators) {
          creator = {
            id: row.creators.id,
            fullName: row.creators.full_name,
            handle: row.creators.handle,
            niche: row.creators.niche as Niche | undefined,
            tone: row.creators.tone,
          };
        }
      }
    }

    return { brief, concept, creator, resolvedCreatorId, existingImageUrl };
  } catch {
    return {};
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

  const parsed = ConceptImageRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid concept-image payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const userId = await getOptionalSessionUserId();
  const hydrated =
    input.campaignId && isValidUuid(input.campaignId)
      ? await hydrateContextFromDb({
          campaignId: input.campaignId,
          creatorId: input.creatorId,
          conceptId: input.conceptId,
        })
      : {};

  if (hydrated.existingImageUrl) {
    const ms = Date.now() - startedAt;
    logP3("concept-image", {
      campaignId: input.campaignId ?? "none",
      conceptId: input.conceptId,
      cached: true,
      hasImage: true,
      durationMs: ms,
      mode: "cache",
      status: 200,
    });
    const payload: ConceptImageRouteResult = {
      imageUrl: hydrated.existingImageUrl,
      cached: true,
      aiLabel: AI_LABEL,
      meta: { source: "cache", ms },
    };
    return NextResponse.json(payload, { status: 200 });
  }

  const resolvedCreatorId = hydrated.resolvedCreatorId ?? input.creatorId;
  const resolvedCreator: ConceptImageCreatorInput | undefined = hydrated.creator
    ? hydrated.creator
    : userId && input.creator
      ? {
          ...input.creator,
          id: resolvedCreatorId,
          niche: input.niche ?? input.creator.niche,
        }
      : input.niche || resolvedCreatorId
        ? { id: resolvedCreatorId, niche: input.niche }
        : undefined;

  const fallbackConceptFromFlat: ConceptImageConceptInput | undefined =
    userId && (input.title || input.hook || input.action)
      ? {
          title: input.title ?? input.hook ?? "Brand Storyboard",
          hook0to3s: input.hook,
          scriptBeats: input.action
            ? [
                {
                  action: input.action,
                  voiceover: input.speechText ?? input.hook ?? "",
                },
              ]
            : undefined,
        }
      : undefined;

  const demoSafe = isP3DemoSafe(req);
  const canCallLive = Boolean(userId || hydrated.concept);
  const shouldTryLive =
    !demoSafe && canCallLive && checkLiveAiLimit(req, "concept-image", userId);
  const releaseSlot = shouldTryLive ? acquireLiveAiSlot("concept-image") : null;
  const allowLive = Boolean(releaseSlot);

  let result;
  try {
    result = await generateAndCacheConceptImage({
      campaignId: input.campaignId,
      creatorId: resolvedCreatorId,
      conceptId: input.conceptId,
      brief: hydrated.brief ?? (userId ? input.brief : undefined),
      brandName: hydrated.brief?.brandName ?? (userId ? input.brandName : undefined),
      speechText: userId ? input.speechText : undefined,
      concept: hydrated.concept ?? (userId ? input.concept : undefined) ?? fallbackConceptFromFlat,
      creator: resolvedCreator,
      customPrompt: userId ? input.prompt : undefined,
      allowLive,
    });
  } finally {
    releaseSlot?.();
  }

  const ms = Date.now() - startedAt;
  logP3("concept-image", {
    campaignId: input.campaignId ?? "none",
    conceptId: input.conceptId,
    cached: result.cached,
    hasImage: Boolean(result.imageUrl),
    durationMs: ms,
    mode: result.source,
    status: 200,
  });

  const payload: ConceptImageRouteResult = {
    imageUrl: result.imageUrl,
    cached: result.cached,
    aiLabel: AI_LABEL,
    meta: { source: result.source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
