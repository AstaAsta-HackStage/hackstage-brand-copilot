import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import {
  PRESET_VOICES,
  VOICEOVER_EDITORIAL_SETTINGS,
  VOICEOVER_FALLBACK_MODEL_ID,
  VOICEOVER_LANGUAGE_CODE,
  VOICEOVER_MODEL_ID,
  VOICEOVER_OUTPUT_FORMAT,
  buildVoiceoverStoragePath,
  checkVoiceoverCache,
  resolveVoiceForCreator,
  resolveVoiceSettingsForConcept,
  streamToBuffer,
  syncConceptAudioUrl,
  truncateVoiceoverText,
  uploadVoiceoverToStorage,
} from "./cache";
import { getElevenLabsClient, getSupabaseWriteClient } from "./client";
import { withTimeout } from "./schemas";
import { HUMANIZED_CONCEPT_SCRIPTS, prepareTextForSpeech } from "./speech";
import {
  MOCK_CAMPAIGN_IDS,
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_VOLTZ,
} from "../mock-data";

async function main() {
  const elevenLabs = getElevenLabsClient();
  const writeDb = getSupabaseWriteClient();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());

  const status = {
    hasGemini,
    hasElevenLabs: Boolean(elevenLabs),
    hasSupabaseWrite: Boolean(writeDb),
  };

  if (!elevenLabs || !writeDb) {
    console.log(
      JSON.stringify({
        ok: false,
        reason: "Missing ELEVENLABS_API_KEY or SUPABASE_SERVICE_ROLE_KEY in .env.local",
        status,
        prewarmed: 0,
      }),
    );
    return;
  }

  const fallbackPitchEntries: {
    campaignId: string | undefined;
    conceptId: string;
    creatorId: string;
    rawText: string;
  }[] = [
    {
      campaignId: undefined,
      conceptId: "concept-voltz-mara-1",
      creatorId: "c0000000-0000-4000-8000-000000000001",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-mara-1"],
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-tudor-1",
      creatorId: "c0000000-0000-4000-8000-000000000002",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-tudor-1"],
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-anca-1",
      creatorId: "c0000000-0000-4000-8000-000000000003",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-anca-1"],
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-rares-1",
      creatorId: "c0000000-0000-4000-8000-000000000004",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-rares-1"],
    },
  ];

  const allItems = [
    ...MOCK_CONCEPTS_VOLTZ.map((c) => ({
      campaignId: MOCK_CAMPAIGN_IDS.voltz as string | undefined,
      conceptId: c.id,
      creatorId: c.creatorId,
      rawText: `${c.hook0to3s} ${c.scriptBeats.map((b) => b.voiceover).join(" ")}`,
    })),
    ...MOCK_CONCEPTS_LUMINA.map((c) => ({
      campaignId: MOCK_CAMPAIGN_IDS.lumina as string | undefined,
      conceptId: c.id,
      creatorId: c.creatorId,
      rawText: `${c.hook0to3s} ${c.scriptBeats.map((b) => b.voiceover).join(" ")}`,
    })),
    ...fallbackPitchEntries,
  ];

  let hits = 0;
  let generated = 0;
  let failed = 0;

  for (const { campaignId, conceptId, creatorId, rawText } of allItems) {
    const cleanText = truncateVoiceoverText(
      prepareTextForSpeech(rawText, conceptId),
      450,
    );
    const voiceId = resolveVoiceForCreator({ creatorId });
    const storagePath = buildVoiceoverStoragePath(conceptId, voiceId, cleanText);

    const existingUrl = await checkVoiceoverCache(storagePath);
    if (existingUrl) {
      if (campaignId) {
        await syncConceptAudioUrl(campaignId, creatorId, conceptId, existingUrl);
      }
      hits++;
      continue;
    }

    const candidates =
      voiceId === PRESET_VOICES.energetic
        ? [voiceId]
        : [voiceId, PRESET_VOICES.energetic];

    let done = false;
    const voiceSettings = resolveVoiceSettingsForConcept(conceptId);
    const modelCandidates = [VOICEOVER_MODEL_ID, VOICEOVER_FALLBACK_MODEL_ID];
    outer: for (const activeModelId of modelCandidates) {
      for (const activeVoiceId of candidates) {
        try {
          const stream = await withTimeout(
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
            `prewarm-${conceptId}-${activeModelId}`,
          );
          const buffer = await streamToBuffer(stream);
          const activePath =
            activeVoiceId === voiceId
              ? storagePath
              : buildVoiceoverStoragePath(conceptId, activeVoiceId, cleanText);
          const uploadedUrl = await uploadVoiceoverToStorage(activePath, buffer);
          if (uploadedUrl) {
            if (campaignId) {
              await syncConceptAudioUrl(campaignId, creatorId, conceptId, uploadedUrl);
            }
            generated++;
            done = true;
            break outer;
          }
        } catch {
        }
      }
    }
    if (!done) {
      failed++;
    }
  }

  console.log(
    JSON.stringify({
      ok: failed === 0,
      status,
      format: VOICEOVER_OUTPUT_FORMAT,
      totalConcepts: allItems.length,
      cacheHits: hits,
      newlyGenerated: generated,
      failed,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
