import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });

import {
  VOICEOVER_OUTPUT_FORMAT,
  synthesizeAndCacheVoiceover,
} from "./cache";
import {
  getConceptImageModel,
  getElevenLabsClient,
  getGeminiClient,
  getSupabaseWriteClient,
} from "./client";
import { generateAndCacheConceptImage } from "./concept-image";
import { HUMANIZED_CONCEPT_SCRIPTS, buildConceptVoiceoverText } from "./speech";
import {
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_TROTIX,
  MOCK_BRIEF_VOLTZ,
  MOCK_CAMPAIGN_IDS,
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_TROTIX,
  MOCK_CONCEPTS_VOLTZ,
  MOCK_CREATORS,
} from "../mock-data";
import type { BriefExtracted, TikTokConcept } from "@/types/schema";

async function runWithConcurrency<T>(
  tasks: readonly (() => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      results[idx] = await tasks[idx]();
    }
  }

  const workers = Array.from(
    { length: Math.min(Math.max(1, limit), tasks.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

function selectFirstConceptPerCreator(
  concepts: readonly TikTokConcept[],
): TikTokConcept[] {
  const seenCreators = new Set<string>();
  const primary: TikTokConcept[] = [];
  for (const c of concepts) {
    if (seenCreators.has(c.creatorId)) continue;
    seenCreators.add(c.creatorId);
    primary.push(c);
  }
  return primary;
}

async function main() {
  const elevenLabs = getElevenLabsClient();
  const gemini = getGeminiClient();
  const writeDb = getSupabaseWriteClient();

  const status = {
    hasGemini: Boolean(gemini),
    hasElevenLabs: Boolean(elevenLabs),
    hasSupabaseWrite: Boolean(writeDb),
  };

  if (!writeDb) {
    console.log(
      JSON.stringify({
        ok: false,
        reason: "Missing SUPABASE_SERVICE_ROLE_KEY in .env.local",
        status,
      }),
    );
    return;
  }

  const creatorById = new Map(MOCK_CREATORS.map((c) => [c.id, c]));

  const fallbackPitchEntries: {
    campaignId: string | undefined;
    conceptId: string;
    creatorId: string;
    rawText: string;
    industry?: string;
  }[] = [
    {
      campaignId: undefined,
      conceptId: "concept-voltz-mara-1",
      creatorId: "c0000000-0000-4000-8000-000000000001",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-mara-1"],
      industry: MOCK_BRIEF_VOLTZ.industry,
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-tudor-1",
      creatorId: "c0000000-0000-4000-8000-000000000002",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-tudor-1"],
      industry: MOCK_BRIEF_VOLTZ.industry,
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-anca-1",
      creatorId: "c0000000-0000-4000-8000-000000000003",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-anca-1"],
      industry: MOCK_BRIEF_VOLTZ.industry,
    },
    {
      campaignId: undefined,
      conceptId: "concept-voltz-rares-1",
      creatorId: "c0000000-0000-4000-8000-000000000004",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-rares-1"],
      industry: MOCK_BRIEF_VOLTZ.industry,
    },
  ];

  const allVoiceItems = [
    ...MOCK_CONCEPTS_VOLTZ.map((c) => ({
      campaignId: MOCK_CAMPAIGN_IDS.voltz as string | undefined,
      conceptId: c.id,
      creatorId: c.creatorId,
      rawText: buildConceptVoiceoverText(c),
      industry: MOCK_BRIEF_VOLTZ.industry,
    })),
    ...MOCK_CONCEPTS_LUMINA.map((c) => ({
      campaignId: MOCK_CAMPAIGN_IDS.lumina as string | undefined,
      conceptId: c.id,
      creatorId: c.creatorId,
      rawText: buildConceptVoiceoverText(c),
      industry: MOCK_BRIEF_LUMINA.industry,
    })),
    ...MOCK_CONCEPTS_TROTIX.map((c) => ({
      campaignId: MOCK_CAMPAIGN_IDS.trotix as string | undefined,
      conceptId: c.id,
      creatorId: c.creatorId,
      rawText: buildConceptVoiceoverText(c),
      industry: MOCK_BRIEF_TROTIX.industry,
    })),
    ...fallbackPitchEntries,
  ];

  let voiceHits = 0;
  let voiceGenerated = 0;
  let voiceFailed = 0;

  if (elevenLabs) {
    const voiceTasks = allVoiceItems.map((item) => async () => {
      const creator = creatorById.get(item.creatorId);
      const res = await synthesizeAndCacheVoiceover({
        conceptId: item.conceptId,
        text: item.rawText,
        campaignId: item.campaignId,
        creatorId: item.creatorId,
        creatorName: creator?.fullName,
        niche: creator?.niche,
        industry: item.industry,
        allowLive: true,
      });
      if (!res.audioUrl) {
        voiceFailed++;
      } else if (res.cached) {
        voiceHits++;
      } else {
        voiceGenerated++;
      }
    });
    await runWithConcurrency(voiceTasks, 3);
  }

  const imageCampaignGroups: {
    campaignId: string;
    brief: BriefExtracted;
    concepts: TikTokConcept[];
  }[] = [
    {
      campaignId: MOCK_CAMPAIGN_IDS.voltz,
      brief: MOCK_BRIEF_VOLTZ,
      concepts: selectFirstConceptPerCreator(MOCK_CONCEPTS_VOLTZ),
    },
    {
      campaignId: MOCK_CAMPAIGN_IDS.lumina,
      brief: MOCK_BRIEF_LUMINA,
      concepts: selectFirstConceptPerCreator(MOCK_CONCEPTS_LUMINA),
    },
    {
      campaignId: MOCK_CAMPAIGN_IDS.trotix,
      brief: MOCK_BRIEF_TROTIX,
      concepts: selectFirstConceptPerCreator(MOCK_CONCEPTS_TROTIX),
    },
  ];

  const allImageItems = imageCampaignGroups.flatMap((group) =>
    group.concepts.map((concept) => ({
      campaignId: group.campaignId,
      brief: group.brief,
      concept,
    })),
  );

  let imageHits = 0;
  let imageGenerated = 0;
  let imageFailed = 0;

  if (gemini) {
    const imageTasks = allImageItems.map((item) => async () => {
      const creator = creatorById.get(item.concept.creatorId);
      const res = await generateAndCacheConceptImage({
        campaignId: item.campaignId,
        creatorId: item.concept.creatorId,
        conceptId: item.concept.id,
        brief: item.brief,
        concept: {
          title: item.concept.title,
          hook0to3s: item.concept.hook0to3s,
          scriptBeats: item.concept.scriptBeats,
        },
        creator: creator
          ? {
              id: creator.id,
              fullName: creator.fullName,
              handle: creator.handle,
              niche: creator.niche,
              tone: creator.tone,
            }
          : { id: item.concept.creatorId },
        allowLive: true,
      });
      if (!res.imageUrl) {
        imageFailed++;
      } else if (res.cached) {
        imageHits++;
      } else {
        imageGenerated++;
      }
    });
    await runWithConcurrency(imageTasks, 4);
  }

  console.log(
    JSON.stringify({
      ok: voiceFailed === 0 && imageFailed === 0,
      status,
      voice: {
        format: VOICEOVER_OUTPUT_FORMAT,
        totalConcepts: allVoiceItems.length,
        cacheHits: voiceHits,
        newlyGenerated: voiceGenerated,
        failed: voiceFailed,
      },
      images: {
        model: getConceptImageModel(),
        totalConcepts: allImageItems.length,
        cacheHits: imageHits,
        newlyGenerated: imageGenerated,
        failed: imageFailed,
      },
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
