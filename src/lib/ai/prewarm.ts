import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import {
  VOICEOVER_MODEL_ID,
  VOICEOVER_OUTPUT_FORMAT,
  buildVoiceoverStoragePath,
  checkVoiceoverCache,
  resolvePresetVoiceId,
  streamToBuffer,
  syncConceptAudioUrl,
  truncateVoiceoverText,
  uploadVoiceoverToStorage,
} from "./cache";
import { getElevenLabsClient, getSupabaseWriteClient } from "./client";
import { withTimeout } from "./schemas";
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

  const allConcepts = [
    ...MOCK_CONCEPTS_VOLTZ.map((c) => ({ campaignId: MOCK_CAMPAIGN_IDS.voltz, concept: c })),
    ...MOCK_CONCEPTS_LUMINA.map((c) => ({ campaignId: MOCK_CAMPAIGN_IDS.lumina, concept: c })),
  ];

  let hits = 0;
  let generated = 0;
  let failed = 0;

  for (const { campaignId, concept } of allConcepts) {
    const rawText = `${concept.hook0to3s} ${concept.scriptBeats.map((b) => b.voiceover).join(" ")}`;
    const cleanText = truncateVoiceoverText(rawText, 450);
    const voiceId = resolvePresetVoiceId(undefined, campaignId === MOCK_CAMPAIGN_IDS.lumina ? "calm" : "energetic");
    const storagePath = buildVoiceoverStoragePath(concept.id, voiceId, cleanText);

    const existingUrl = await checkVoiceoverCache(storagePath);
    if (existingUrl) {
      await syncConceptAudioUrl(campaignId, concept.creatorId, concept.id, existingUrl);
      hits++;
      continue;
    }

    try {
      const stream = await withTimeout(
        elevenLabs.textToSpeech.convert(voiceId, {
          text: cleanText,
          modelId: VOICEOVER_MODEL_ID,
          outputFormat: VOICEOVER_OUTPUT_FORMAT,
        }),
        14_000,
        `prewarm-${concept.id}`,
      );
      const buffer = await streamToBuffer(stream);
      const uploadedUrl = await uploadVoiceoverToStorage(storagePath, buffer);
      if (uploadedUrl) {
        await syncConceptAudioUrl(campaignId, concept.creatorId, concept.id, uploadedUrl);
        generated++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  console.log(
    JSON.stringify({
      ok: failed === 0,
      status,
      totalConcepts: allConcepts.length,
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
