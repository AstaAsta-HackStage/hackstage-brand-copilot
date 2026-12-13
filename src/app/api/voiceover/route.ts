import { NextResponse } from "next/server";
import { synthesizeAndCacheVoiceover } from "@/lib/ai/cache";
import { getSupabaseReadClient } from "@/lib/ai/client";
import {
  VoiceoverRouteInputSchema,
  acquireLiveAiSlot,
  checkLiveAiLimit,
  getOptionalSessionUser,
  isP3DemoSafe,
  isValidUuid,
  logP3,
} from "@/lib/ai/schemas";
import { buildConceptVoiceoverText } from "@/lib/ai/speech";
import { canActAsBrand, canActAsCreator, canManageAgency } from "@/lib/auth";
import { AI_LABEL, type CampaignStatus, type Niche, type VoiceoverResponse } from "@/types/schema";

export const maxDuration = 60;

type VoiceoverRouteResult = VoiceoverResponse & { aiLabel: typeof AI_LABEL };

async function hydrateVoiceoverConceptFromDb(params: {
  campaignId?: string;
  creatorId?: string;
  conceptId: string;
}): Promise<{
  agencyId?: string;
  campaignStatus?: CampaignStatus;
  existingAudioUrl?: string;
  concept?: { hook0to3s: string; scriptBeats: { voiceover: string }[] };
  creatorId?: string;
  creatorName?: string;
  niche?: Niche;
  industry?: string;
}> {
  if (!isValidUuid(params.campaignId)) return {};
  const db = getSupabaseReadClient();
  if (!db) return {};

  try {
    const [campRes, ccRes] = await Promise.all([
      db
        .from("campaigns")
        .select("agency_id, status, brief_json")
        .eq("id", params.campaignId)
        .maybeSingle(),
      db
        .from("campaign_creators")
        .select("creator_id, concepts_json, creators(id, full_name, niche)")
        .eq("campaign_id", params.campaignId),
    ]);

    const agencyId =
      !campRes.error && typeof campRes.data?.agency_id === "string"
        ? campRes.data.agency_id
        : undefined;
    const campaignStatus =
      !campRes.error && typeof campRes.data?.status === "string"
        ? (campRes.data.status as CampaignStatus)
        : undefined;

    const industry =
      !campRes.error &&
      campRes.data?.brief_json &&
      typeof campRes.data.brief_json === "object" &&
      "industry" in campRes.data.brief_json &&
      typeof (campRes.data.brief_json as { industry?: unknown }).industry === "string"
        ? (campRes.data.brief_json as { industry: string }).industry
        : undefined;

    if (ccRes.error || !Array.isArray(ccRes.data)) {
      return { agencyId, campaignStatus, industry };
    }

    for (const row of ccRes.data as {
      creator_id?: string;
      concepts_json?: unknown;
      creators?: { id?: string; full_name?: string; niche?: string } | null;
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
            audioUrl?: unknown;
            hook0to3s?: unknown;
            scriptBeats?: unknown;
          }
        | undefined;

      if (!matched) continue;

      const existingAudioUrl =
        typeof matched.audioUrl === "string" && matched.audioUrl.trim().length > 0
          ? matched.audioUrl.trim()
          : undefined;
      const hook0to3s = typeof matched.hook0to3s === "string" ? matched.hook0to3s : "";
      const scriptBeats = Array.isArray(matched.scriptBeats)
        ? matched.scriptBeats.filter(
            (b): b is { voiceover: string } =>
              Boolean(b) &&
              typeof b === "object" &&
              "voiceover" in b &&
              typeof (b as { voiceover?: unknown }).voiceover === "string",
          )
        : [];

      return {
        agencyId,
        campaignStatus,
        existingAudioUrl,
        concept: hook0to3s || scriptBeats.length > 0 ? { hook0to3s, scriptBeats } : undefined,
        creatorId: row.creator_id ?? params.creatorId,
        creatorName: row.creators?.full_name,
        niche: row.creators?.niche as Niche | undefined,
        industry,
      };
    }

    return { agencyId, campaignStatus, industry };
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

  const parsed = VoiceoverRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Date invalide pentru generarea audio.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const sessionUser = await getOptionalSessionUser();
  const hydrated = isValidUuid(input.campaignId)
    ? await hydrateVoiceoverConceptFromDb({
        campaignId: input.campaignId,
        creatorId: input.creatorId,
        conceptId: input.conceptId,
      })
    : {};

  const resolvedCreatorId = hydrated.creatorId ?? input.creatorId;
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

  if (hydrated.existingAudioUrl) {
    const ms = Date.now() - startedAt;
    logP3("voiceover", {
      conceptId: input.conceptId,
      cached: true,
      durationMs: ms,
      mode: "cache",
      status: 200,
    });
    const payload: VoiceoverRouteResult = {
      audioUrl: hydrated.existingAudioUrl,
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

  const demoSafe = isP3DemoSafe(req);
  const canCallLive = hasDbConcept || isAgencyAdmin;
  const userId = sessionUser?.id ?? null;

  const authoritativeText = hydrated.concept
    ? buildConceptVoiceoverText(hydrated.concept)
    : input.text;

  const result = await synthesizeAndCacheVoiceover({
    conceptId: input.conceptId,
    text: authoritativeText,
    campaignId: input.campaignId,
    creatorId: resolvedCreatorId,
    creatorName: hydrated.creatorName,
    niche: hydrated.niche,
    industry: hydrated.industry,
    voiceId: hasDbConcept && !isAgencyOrCreator ? undefined : input.voiceId,
    voiceStyle: hasDbConcept && !isAgencyOrCreator ? undefined : input.voiceStyle,
    allowLive: !demoSafe && canCallLive,
    syncDb: hasDbConcept,
    acquireLiveSlot:
      !demoSafe && canCallLive
        ? () =>
            checkLiveAiLimit(req, "voiceover", userId)
              ? acquireLiveAiSlot("voiceover")
              : null
        : undefined,
  });

  const ms = Date.now() - startedAt;
  logP3("voiceover", {
    conceptId: input.conceptId,
    voiceId: result.voiceId,
    cached: result.cached,
    durationMs: ms,
    mode: result.source,
    status: 200,
  });

  const payload: VoiceoverRouteResult = {
    audioUrl: result.audioUrl,
    cached: result.cached,
    aiLabel: AI_LABEL,
    meta: { source: result.source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
