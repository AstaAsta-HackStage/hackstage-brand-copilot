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
  getOptionalSessionUser,
  isP3DemoSafe,
  isValidUuid,
  logP3,
} from "@/lib/ai/schemas";
import { canActAsBrand, canActAsCreator, canManageAgency } from "@/lib/auth";
import {
  AI_LABEL,
  BriefExtractedSchema,
  type BriefExtracted,
  type CampaignStatus,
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
  agencyId?: string;
  campaignStatus?: CampaignStatus;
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
        .select("agency_id, status, brief_json")
        .eq("id", params.campaignId)
        .maybeSingle(),
      db
        .from("campaign_creators")
        .select("creator_id, concepts_json, creators(id, full_name, handle, niche, tone)")
        .eq("campaign_id", params.campaignId),
    ]);

    const agencyId =
      !campaignRes.error && typeof campaignRes.data?.agency_id === "string"
        ? campaignRes.data.agency_id
        : undefined;
    const campaignStatus =
      !campaignRes.error && typeof campaignRes.data?.status === "string"
        ? (campaignRes.data.status as CampaignStatus)
        : undefined;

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

    return {
      agencyId,
      campaignStatus,
      brief,
      concept,
      creator,
      resolvedCreatorId,
      existingImageUrl,
    };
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
    return NextResponse.json({ error: "Corpul cererii nu este JSON valid." }, { status: 400 });
  }

  const parsed = ConceptImageRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Date invalide pentru generarea imaginii.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const sessionUser = await getOptionalSessionUser();
  const hydrated =
    input.campaignId && isValidUuid(input.campaignId)
      ? await hydrateContextFromDb({
          campaignId: input.campaignId,
          creatorId: input.creatorId,
          conceptId: input.conceptId,
        })
      : {};

  const resolvedCreatorId = hydrated.resolvedCreatorId ?? input.creatorId;
  const hasDbConcept = Boolean(hydrated.concept);
  const isAgencyOrCreator = Boolean(
    sessionUser &&
      hydrated.agencyId &&
      (canManageAgency(sessionUser, hydrated.agencyId) ||
        (resolvedCreatorId &&
          canActAsCreator(sessionUser, resolvedCreatorId, hydrated.agencyId))),
  );
  const isAuthorizedForCampaign = Boolean(
    isAgencyOrCreator ||
      (sessionUser &&
        input.campaignId &&
        isValidUuid(input.campaignId) &&
        canActAsBrand(sessionUser, input.campaignId)),
  );

  if (hydrated.agencyId) {
    if (hydrated.campaignStatus === "draft" && !isAgencyOrCreator) {
      return NextResponse.json(
        { error: "Contul tău nu are acces aici." },
        { status: 403 },
      );
    }
    if (!hasDbConcept && sessionUser && !isAuthorizedForCampaign) {
      return NextResponse.json(
        { error: "Contul tău nu are acces aici." },
        { status: 403 },
      );
    }
  }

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

  const isAgencyAdmin = Boolean(
    sessionUser &&
      (sessionUser.role === "super_admin" || sessionUser.role === "agency_admin") &&
      (!hydrated.agencyId || canManageAgency(sessionUser, hydrated.agencyId)),
  );

  const canUseCustomPayload = !hasDbConcept && isAgencyAdmin;

  const resolvedCreator: ConceptImageCreatorInput | undefined = hydrated.creator
    ? hydrated.creator
    : canUseCustomPayload && input.creator
      ? {
          ...input.creator,
          id: resolvedCreatorId,
          niche: input.niche ?? input.creator.niche,
        }
      : input.niche || resolvedCreatorId
        ? { id: resolvedCreatorId, niche: input.niche }
        : undefined;

  const fallbackConceptFromFlat: ConceptImageConceptInput | undefined =
    canUseCustomPayload && (input.title || input.hook || input.action)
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
  const canCallLive = hasDbConcept || isAgencyAdmin;
  const userId = sessionUser?.id ?? null;

  const result = await generateAndCacheConceptImage({
    campaignId: input.campaignId,
    creatorId: resolvedCreatorId,
    conceptId: input.conceptId,
    brief: hydrated.brief ?? (canUseCustomPayload ? input.brief : undefined),
    brandName: hydrated.brief?.brandName ?? (canUseCustomPayload ? input.brandName : undefined),
    speechText: canUseCustomPayload ? input.speechText : undefined,
    concept: hydrated.concept ?? (canUseCustomPayload ? input.concept : undefined) ?? fallbackConceptFromFlat,
    creator: resolvedCreator,
    customPrompt: canUseCustomPayload ? input.prompt : undefined,
    allowLive: !demoSafe && canCallLive,
    syncDb: hasDbConcept,
    acquireLiveSlot:
      !demoSafe && canCallLive
        ? () =>
            checkLiveAiLimit(req, "concept-image", userId)
              ? acquireLiveAiSlot("concept-image")
              : null
        : undefined,
  });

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
