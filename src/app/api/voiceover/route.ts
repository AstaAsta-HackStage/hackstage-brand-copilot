import { NextResponse } from "next/server";
import {
  PRESET_VOICES,
  VOICEOVER_EDITORIAL_SETTINGS,
  VOICEOVER_FALLBACK_MODEL_ID,
  VOICEOVER_LANGUAGE_CODE,
  VOICEOVER_MODEL_ID,
  VOICEOVER_OUTPUT_FORMAT,
  buildVoiceoverStoragePath,
  checkVoiceoverCache,
  getPrewarmedFallbackVoiceoverUrl,
  resolveVoiceForCreator,
  resolveVoiceSettingsForConcept,
  streamToBuffer,
  syncConceptAudioUrl,
  truncateVoiceoverText,
  uploadVoiceoverToStorage,
} from "@/lib/ai/cache";
import { getElevenLabsClient } from "@/lib/ai/client";
import {
  VoiceoverRouteInputSchema,
  allowLiveAiCall,
  isP3DemoSafe,
  logP3,
  withTimeout,
} from "@/lib/ai/schemas";
import { prepareTextForSpeech } from "@/lib/ai/speech";
import { AI_LABEL, type ResponseMeta, type VoiceoverResponse } from "@/types/schema";

export const maxDuration = 60;

type VoiceoverRouteResult = VoiceoverResponse & { aiLabel: typeof AI_LABEL };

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
  const voiceId = resolveVoiceForCreator({
    voiceId: input.voiceId,
    voiceStyle: input.voiceStyle,
    creatorId: input.creatorId,
  });
  const cleanText = truncateVoiceoverText(
    prepareTextForSpeech(input.text, input.conceptId),
    450,
  );
  const storagePath = buildVoiceoverStoragePath(input.conceptId, voiceId, cleanText);

  const cachedUrl = await checkVoiceoverCache(storagePath);
  if (cachedUrl) {
    if (input.campaignId && input.creatorId) {
      await syncConceptAudioUrl(
        input.campaignId,
        input.creatorId,
        input.conceptId,
        cachedUrl,
      );
    }
    const ms = Date.now() - startedAt;
    logP3("voiceover", {
      conceptId: input.conceptId,
      voiceId,
      cached: true,
      durationMs: ms,
      mode: "cache",
      status: 200,
    });
    const payload: VoiceoverRouteResult = {
      audioUrl: cachedUrl,
      cached: true,
      aiLabel: AI_LABEL,
      meta: { source: "cache", ms },
    };
    return NextResponse.json(payload, { status: 200 });
  }

  const elevenLabs = getElevenLabsClient();
  const demoSafe = isP3DemoSafe(req);

  if (demoSafe || !elevenLabs || !allowLiveAiCall(req, "voiceover", 40)) {
    const fallbackUrl = await getPrewarmedFallbackVoiceoverUrl(
      input.creatorId,
      input.conceptId,
    );
    const ms = Date.now() - startedAt;
    logP3("voiceover", {
      conceptId: input.conceptId,
      voiceId,
      cached: Boolean(fallbackUrl),
      durationMs: ms,
      mode: "cache",
      status: 200,
    });
    const payload: VoiceoverRouteResult = {
      audioUrl: fallbackUrl,
      cached: Boolean(fallbackUrl),
      aiLabel: AI_LABEL,
      meta: { source: "cache", ms },
    };
    return NextResponse.json(payload, { status: 200 });
  }

  let audioUrl = "";
  let source: ResponseMeta["source"] = "live";
  const voiceCandidates =
    voiceId === PRESET_VOICES.energetic
      ? [voiceId]
      : [voiceId, PRESET_VOICES.energetic];

  const voiceSettings = resolveVoiceSettingsForConcept(input.conceptId, input.voiceStyle);
  const modelCandidates = [VOICEOVER_MODEL_ID, VOICEOVER_FALLBACK_MODEL_ID];

  outer: for (const activeModelId of modelCandidates) {
    for (const activeVoiceId of voiceCandidates) {
      try {
        const audioStream = await withTimeout(
          elevenLabs.textToSpeech.convert(activeVoiceId, {
            text: cleanText,
            modelId: activeModelId,
            languageCode: VOICEOVER_LANGUAGE_CODE,
            outputFormat: VOICEOVER_OUTPUT_FORMAT,
            voiceSettings:
              activeModelId === VOICEOVER_MODEL_ID
                ? voiceSettings
                : VOICEOVER_EDITORIAL_SETTINGS,
          }),
          14_000,
          `elevenlabs-tts-${activeModelId}`,
        );

        const audioBuffer = await streamToBuffer(audioStream);
        const activePath =
          activeVoiceId === voiceId
            ? storagePath
            : buildVoiceoverStoragePath(input.conceptId, activeVoiceId, cleanText);
        const uploadedUrl = await uploadVoiceoverToStorage(activePath, audioBuffer);

        if (uploadedUrl) {
          audioUrl = uploadedUrl;
          await syncConceptAudioUrl(
            input.campaignId,
            input.creatorId,
            input.conceptId,
            uploadedUrl,
          );
        } else {
          audioUrl = `data:audio/mpeg;base64,${audioBuffer.toString("base64")}`;
        }
        source = "live";
        break outer;
      } catch {
        audioUrl = "";
        source = "cache";
      }
    }
  }

  if (!audioUrl) {
    audioUrl = await getPrewarmedFallbackVoiceoverUrl(input.creatorId, input.conceptId);
    source = "cache";
  }

  const ms = Date.now() - startedAt;
  logP3("voiceover", {
    conceptId: input.conceptId,
    voiceId,
    cached: source === "cache" && Boolean(audioUrl),
    durationMs: ms,
    mode: source,
    status: 200,
  });

  const payload: VoiceoverRouteResult = {
    audioUrl,
    cached: source === "cache" && Boolean(audioUrl),
    aiLabel: AI_LABEL,
    meta: { source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
