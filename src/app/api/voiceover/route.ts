import { NextResponse } from "next/server";
import { synthesizeAndCacheVoiceover } from "@/lib/ai/cache";
import { getSupabaseReadClient } from "@/lib/ai/client";
import {
  VoiceoverRouteInputSchema,
  acquireLiveAiSlot,
  checkLiveAiLimit,
  getOptionalSessionUserId,
  isP3DemoSafe,
  isValidUuid,
  logP3,
} from "@/lib/ai/schemas";
import { buildConceptVoiceoverText } from "@/lib/ai/speech";
import { AI_LABEL, type Niche, type VoiceoverResponse } from "@/types/schema";

export const maxDuration = 60;

type VoiceoverRouteResult = VoiceoverResponse & { aiLabel: typeof AI_LABEL };

async function hydrateVoiceoverConceptFromDb(params: {
  campaignId?: string;
  creatorId?: string;
  conceptId: string;
}): Promise<{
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
        .select("brief_json")
        .eq("id", params.campaignId)
        .maybeSingle(),
      db
        .from("campaign_creators")
        .select("creator_id, concepts_json, creators(id, full_name, niche)")
        .eq("campaign_id", params.campaignId),
    ]);

    const industry =
      !campRes.error &&
      campRes.data?.brief_json &&
      typeof campRes.data.brief_json === "object" &&
      "industry" in campRes.data.brief_json &&
      typeof (campRes.data.brief_json as { industry?: unknown }).industry === "string"
        ? (campRes.data.brief_json as { industry: string }).industry
        : undefined;

    if (ccRes.error || !Array.isArray(ccRes.data)) {
      return { industry };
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
        ? matched.scriptBeats
            .filter(
              (b): b is { voiceover: string } =>
                Boolean(b) &&
                typeof b === "object" &&
                "voiceover" in b &&
                typeof (b as { voiceover?: unknown }).voiceover === "string",
            )
        : [];

      return {
        existingAudioUrl,
        concept: hook0to3s || scriptBeats.length > 0 ? { hook0to3s, scriptBeats } : undefined,
        creatorId: row.creator_id ?? params.creatorId,
        creatorName: row.creators?.full_name,
        niche: row.creators?.niche as Niche | undefined,
        industry,
      };
    }

    return { industry };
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

  const parsed = VoiceoverRouteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid voiceover payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const userId = await getOptionalSessionUserId();
  const hydrated = isValidUuid(input.campaignId)
    ? await hydrateVoiceoverConceptFromDb({
        campaignId: input.campaignId,
        creatorId: input.creatorId,
        conceptId: input.conceptId,
      })
    : {};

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

  const demoSafe = isP3DemoSafe(req);
  const canCallLive = Boolean(userId || hydrated.concept);
  const shouldTryLive =
    !demoSafe && canCallLive && checkLiveAiLimit(req, "voiceover", userId);
  const releaseSlot = shouldTryLive ? acquireLiveAiSlot("voiceover") : null;
  const allowLive = Boolean(releaseSlot);

  const authoritativeText = hydrated.concept
    ? buildConceptVoiceoverText(hydrated.concept)
    : input.text;

  let result;
  try {
    result = await synthesizeAndCacheVoiceover({
      conceptId: input.conceptId,
      text: authoritativeText,
      campaignId: input.campaignId,
      creatorId: hydrated.creatorId ?? input.creatorId,
      creatorName: hydrated.creatorName,
      niche: hydrated.niche,
      industry: hydrated.industry,
      voiceId: userId ? input.voiceId : undefined,
      voiceStyle: userId ? input.voiceStyle : undefined,
      allowLive,
    });
  } finally {
    releaseSlot?.();
  }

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
