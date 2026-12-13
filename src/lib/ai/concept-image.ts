import { createHash } from "node:crypto";
import { enqueueConceptRowUpdate, resolveCreatorGender } from "@/lib/ai/cache";
import {
  getConceptImageModel,
  getGeminiClient,
  getSupabaseWriteClient,
} from "@/lib/ai/client";
import { SimpleLruCache } from "@/lib/ai/optimizer";
import { isValidUuid, withTimeout } from "@/lib/ai/schemas";
import { cleanSpokenRomanian, prepareTextForSpeech } from "@/lib/ai/speech";
import {
  MOCK_BRIEF_LUMINA,
  MOCK_BRIEF_TROTIX,
  MOCK_BRIEF_VOLTZ,
  MOCK_CAMPAIGN_IDS,
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_TROTIX,
  MOCK_CONCEPTS_VOLTZ,
  MOCK_CREATORS,
} from "@/lib/mock-data";
import { BUCKETS, type BriefExtracted, type Niche, type TikTokConcept } from "@/types/schema";

export const CONCEPT_IMAGES_BUCKET = BUCKETS.conceptImages;
export const CONCEPT_IMAGE_TIMEOUT_MS = 45_000;

const conceptImageUrlMemoryCache = new SimpleLruCache<string, string>(
  128,
  30 * 60 * 1000,
);

export type ConceptImageConceptInput = {
  title: string;
  hook0to3s?: string;
  scriptBeats?: readonly { action: string; voiceover?: string }[];
};

export type ConceptImageCreatorInput = {
  id?: string;
  fullName?: string;
  handle?: string;
  niche?: Niche;
  tone?: string;
};

export function buildConceptImagePrompt(params: {
  brief?: BriefExtracted;
  brandName?: string;
  conceptId?: string;
  speechText?: string;
  concept?: ConceptImageConceptInput;
  creator?: ConceptImageCreatorInput;
  customPrompt?: string;
}): string {
  const {
    brief,
    brandName,
    conceptId,
    speechText,
    concept,
    creator,
    customPrompt,
  } = params;
  const gender = resolveCreatorGender({
    creatorId: creator?.id,
    creatorName: creator?.fullName,
  });
  const creatorAppearance =
    gender === "female"
      ? "a fictional everyday young Romanian woman in her early twenties"
      : gender === "male"
        ? "a fictional everyday young Romanian man in his early twenties"
        : "a fictional everyday young Romanian content creator in their early twenties";

  const visualBeats = (concept?.scriptBeats ?? [])
    .slice(0, 2)
    .map((b) =>
      b.action.replace(/#[a-zA-Z0-9_ăîâșțĂÎÂȘȚ]+/g, "").replace(/[„”"']/g, ""),
    )
    .filter((s) => s.trim().length > 0)
    .join(" ");

  const rawSpeech =
    speechText?.trim() ||
    [
      concept?.hook0to3s ?? "",
      ...(concept?.scriptBeats ?? []).map((b) => b.voiceover ?? ""),
    ]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" ");

  const spokenNarrative = rawSpeech
    ? cleanSpokenRomanian(
        conceptId ? prepareTextForSpeech(rawSpeech, conceptId) : rawSpeech,
      )
    : "";

  const lines: string[] = [
    "Create a photorealistic vertical 9:16 candid smartphone video still frame for a Romanian TikTok or Instagram Reels creator storyboard.",
    `Subject: ${creatorAppearance}${creator?.niche ? ` in the ${creator.niche.replace(/_/g, " ")} lifestyle setting` : ""}, looking natural and authentic, shot in natural or moody creator studio lighting with realistic handheld framing.`,
  ];

  if (brief) {
    lines.push(
      `Brand & product context: ${brief.brandName} (${brief.industry}). Campaign focus: ${brief.objective}.`,
    );
  } else if (brandName?.trim()) {
    lines.push(`Brand & product context: ${brandName.trim()}.`);
  }
  if (concept?.title) {
    lines.push(`Scene concept: ${concept.title}.`);
  }
  if (spokenNarrative) {
    lines.push(`Spoken voiceover script to visualize: "${spokenNarrative.slice(0, 420)}"`);
  }
  if (visualBeats) {
    lines.push(`Visual action to depict: ${visualBeats}`);
  } else if (concept?.hook0to3s && !spokenNarrative) {
    lines.push(`Scene mood: ${concept.hook0to3s}`);
  }
  if (customPrompt?.trim()) {
    lines.push(`Additional visual direction: ${customPrompt.trim()}`);
  }

  const forbidden =
    brief && brief.forbiddenTopics.length > 0
      ? brief.forbiddenTopics.join("; ")
      : "unsafe behavior, minors, misleading claims";
  const competitors =
    brief && brief.competitorBrands.length > 0
      ? brief.competitorBrands.join(", ")
      : "any other competing brands or rival logos";

  lines.push(
    "CRITICAL RULES:",
    "1. Only ordinary FICTIONAL people; never resemble real celebrities or public figures.",
    "2. ZERO text anywhere in the image: NO letters, NO words, NO subtitles, NO captions, NO hashtags, NO watermarks, NO UI icons, NO banners.",
    `3. ZERO competitor products or logos (strictly avoid ${competitors}).`,
    `4. Strictly avoid and never depict any forbidden topics: ${forbidden}.`,
  );

  return lines.join("\n").slice(0, 1800);
}

export function buildConceptImageStoragePath(
  campaignId: string | undefined,
  conceptId: string,
  prompt: string,
): string {
  const safeCampaignId =
    (campaignId ?? "shared").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) ||
    "shared";
  const safeConceptId =
    conceptId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "concept";
  const digest = createHash("sha256")
    .update(`img-v1:${getConceptImageModel()}:9:16:${prompt.trim()}`)
    .digest("hex")
    .slice(0, 16);
  return `${safeCampaignId}/${safeConceptId}-${digest}.jpg`;
}

export function getConceptImagePublicUrl(storagePath: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  return `${baseUrl}/storage/v1/object/public/${CONCEPT_IMAGES_BUCKET}/${storagePath}`;
}

export async function checkConceptImageCache(
  storagePath: string,
): Promise<string | null> {
  const memHit = conceptImageUrlMemoryCache.get(storagePath);
  if (memHit) return memHit;

  const publicUrl = getConceptImagePublicUrl(storagePath);
  if (!publicUrl) return null;

  try {
    const res = await fetch(publicUrl, {
      method: "HEAD",
      redirect: "error",
      signal: AbortSignal.timeout(3_000),
    });
    if (res.ok) {
      conceptImageUrlMemoryCache.set(storagePath, publicUrl);
      return publicUrl;
    }
  } catch {
  }
  return null;
}

export async function uploadConceptImageToStorage(
  storagePath: string,
  imageBuffer: Buffer,
  contentType = "image/jpeg",
): Promise<string | null> {
  const db = getSupabaseWriteClient();
  if (!db) return null;

  try {
    let { error } = await db.storage
      .from(CONCEPT_IMAGES_BUCKET)
      .upload(storagePath, imageBuffer, {
        contentType,
        cacheControl: "31536000",
        upsert: true,
      });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("not found") || msg.includes("bucket")) {
        await db.storage
          .createBucket(CONCEPT_IMAGES_BUCKET, {
            public: true,
            allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
            fileSizeLimit: 10 * 1024 * 1024,
          })
          .catch(() => undefined);

        const retry = await db.storage
          .from(CONCEPT_IMAGES_BUCKET)
          .upload(storagePath, imageBuffer, {
            contentType,
            cacheControl: "31536000",
            upsert: true,
          });
        error = retry.error;
      }
    }

    if (error) return null;

    const { data } = db.storage
      .from(CONCEPT_IMAGES_BUCKET)
      .getPublicUrl(storagePath);
    const url = data?.publicUrl || getConceptImagePublicUrl(storagePath);
    if (url) {
      conceptImageUrlMemoryCache.set(storagePath, url);
    }
    return url;
  } catch {
    return null;
  }
}

export async function syncConceptImageUrl(
  campaignId: string | undefined,
  creatorId: string | undefined,
  conceptId: string,
  imageUrl: string,
): Promise<void> {
  if (!isValidUuid(campaignId) || !imageUrl) return;
  const db = getSupabaseWriteClient();
  if (!db) return;

  await enqueueConceptRowUpdate(
    `${campaignId}:${isValidUuid(creatorId) ? creatorId : "any"}`,
    async () => {
      try {
        let rows: { id: string; concepts_json: unknown }[] = [];
        if (isValidUuid(creatorId)) {
          const { data, error } = await db
            .from("campaign_creators")
            .select("id, concepts_json")
            .eq("campaign_id", campaignId)
            .eq("creator_id", creatorId)
            .maybeSingle();
          if (!error && data) {
            rows = [data as { id: string; concepts_json: unknown }];
          }
        } else {
          const { data, error } = await db
            .from("campaign_creators")
            .select("id, concepts_json")
            .eq("campaign_id", campaignId);
          if (!error && Array.isArray(data)) {
            rows = data as { id: string; concepts_json: unknown }[];
          }
        }

        for (const row of rows) {
          if (!Array.isArray(row.concepts_json)) continue;
          let changed = false;
          const updatedConcepts = row.concepts_json.map((item) => {
            if (
              item &&
              typeof item === "object" &&
              "id" in item &&
              (item as { id?: unknown }).id === conceptId
            ) {
              changed = true;
              return { ...(item as Record<string, unknown>), imageUrl };
            }
            return item;
          });
          if (changed) {
            await db
              .from("campaign_creators")
              .update({ concepts_json: updatedConcepts })
              .eq("id", row.id);
            return;
          }
        }
      } catch {
      }
    },
  );
}

type SeedConceptImageEntry = {
  campaignId: string;
  concept: TikTokConcept;
  brief: BriefExtracted;
};

function buildSeedConceptImageMap(): Map<string, SeedConceptImageEntry> {
  const map = new Map<string, SeedConceptImageEntry>();
  for (const concept of MOCK_CONCEPTS_VOLTZ) {
    map.set(concept.id, {
      campaignId: MOCK_CAMPAIGN_IDS.voltz,
      concept,
      brief: MOCK_BRIEF_VOLTZ,
    });
  }
  for (const concept of MOCK_CONCEPTS_LUMINA) {
    map.set(concept.id, {
      campaignId: MOCK_CAMPAIGN_IDS.lumina,
      concept,
      brief: MOCK_BRIEF_LUMINA,
    });
  }
  for (const concept of MOCK_CONCEPTS_TROTIX) {
    map.set(concept.id, {
      campaignId: MOCK_CAMPAIGN_IDS.trotix,
      concept,
      brief: MOCK_BRIEF_TROTIX,
    });
  }
  return map;
}

const SEED_IMAGE_BY_CONCEPT_ID = buildSeedConceptImageMap();

export async function getPrewarmedSeedConceptImageUrl(
  campaignId: string | undefined,
  conceptId: string,
): Promise<string> {
  const seeded = SEED_IMAGE_BY_CONCEPT_ID.get(conceptId);
  if (!seeded) return "";
  if (campaignId && campaignId !== seeded.campaignId) {
    return "";
  }

  const creatorProfile = MOCK_CREATORS.find((c) => c.id === seeded.concept.creatorId);
  const prompt = buildConceptImagePrompt({
    brief: seeded.brief,
    conceptId: seeded.concept.id,
    concept: seeded.concept,
    creator: creatorProfile
      ? {
          id: creatorProfile.id,
          fullName: creatorProfile.fullName,
          handle: creatorProfile.handle,
          niche: creatorProfile.niche,
          tone: creatorProfile.tone,
        }
      : { id: seeded.concept.creatorId },
  });
  const storagePath = buildConceptImageStoragePath(
    seeded.campaignId,
    seeded.concept.id,
    prompt,
  );
  const url = await checkConceptImageCache(storagePath);
  return url ?? "";
}

function extractInlineImageFromResponse(response: unknown): {
  buffer: Buffer;
  mimeType: string;
} | null {
  const res = response as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
        }>;
      };
    }>;
  };

  const parts = res?.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    const inline = part?.inlineData;
    if (inline?.data && (!inline.mimeType || inline.mimeType.startsWith("image/"))) {
      const buffer = Buffer.from(inline.data, "base64");
      if (buffer.byteLength > 0) {
        return {
          buffer,
          mimeType: inline.mimeType || "image/jpeg",
        };
      }
    }
  }
  return null;
}

export async function generateAndCacheConceptImage(params: {
  campaignId?: string;
  creatorId?: string;
  conceptId: string;
  brief?: BriefExtracted;
  brandName?: string;
  speechText?: string;
  concept?: ConceptImageConceptInput;
  creator?: ConceptImageCreatorInput;
  customPrompt?: string;
  allowLive: boolean;
  syncDb?: boolean;
  acquireLiveSlot?: () => (() => void) | null;
}): Promise<{
  imageUrl: string;
  cached: boolean;
  source: "live" | "cache";
}> {
  const resolvedCreator =
    params.creator ??
    (params.creatorId
      ? (() => {
          const mock = MOCK_CREATORS.find((c) => c.id === params.creatorId);
          return mock
            ? {
                id: mock.id,
                fullName: mock.fullName,
                handle: mock.handle,
                niche: mock.niche,
                tone: mock.tone,
              }
            : { id: params.creatorId };
        })()
      : undefined);

  const prompt = buildConceptImagePrompt({
    brief: params.brief,
    brandName: params.brandName,
    conceptId: params.conceptId,
    speechText: params.speechText,
    concept: params.concept,
    creator: resolvedCreator,
    customPrompt: params.customPrompt,
  });

  const storagePath = buildConceptImageStoragePath(
    params.campaignId,
    params.conceptId,
    prompt,
  );
  const shouldSyncDb = params.syncDb !== false;

  const cachedUrl = await checkConceptImageCache(storagePath);
  if (cachedUrl) {
    if (shouldSyncDb) {
      await syncConceptImageUrl(
        params.campaignId,
        params.creatorId,
        params.conceptId,
        cachedUrl,
      );
    }
    return {
      imageUrl: cachedUrl,
      cached: true,
      source: "cache",
    };
  }

  const gemini = getGeminiClient();
  const releaseSlot =
    params.allowLive && gemini
      ? params.acquireLiveSlot
        ? params.acquireLiveSlot()
        : () => undefined
      : null;

  if (!releaseSlot || !gemini) {
    const seedUrl = await getPrewarmedSeedConceptImageUrl(
      params.campaignId,
      params.conceptId,
    );
    return {
      imageUrl: seedUrl,
      cached: Boolean(seedUrl),
      source: "cache",
    };
  }

  try {
    const model = getConceptImageModel();
    const response = await withTimeout(
      gemini.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            aspectRatio: "9:16",
          },
          abortSignal: AbortSignal.timeout(CONCEPT_IMAGE_TIMEOUT_MS),
        },
      }),
      CONCEPT_IMAGE_TIMEOUT_MS,
      `gemini-concept-image-${params.conceptId}`,
    );

    const extracted = extractInlineImageFromResponse(response);
    if (!extracted) {
      const seedUrl = await getPrewarmedSeedConceptImageUrl(
        params.campaignId,
        params.conceptId,
      );
      return {
        imageUrl: seedUrl,
        cached: Boolean(seedUrl),
        source: "cache",
      };
    }

    const uploadedUrl = await uploadConceptImageToStorage(
      storagePath,
      extracted.buffer,
      extracted.mimeType,
    );

    if (uploadedUrl) {
      if (shouldSyncDb) {
        await syncConceptImageUrl(
          params.campaignId,
          params.creatorId,
          params.conceptId,
          uploadedUrl,
        );
      }
      return {
        imageUrl: uploadedUrl,
        cached: false,
        source: "live",
      };
    }
  } catch {
  } finally {
    releaseSlot();
  }

  const seedUrl = await getPrewarmedSeedConceptImageUrl(
    params.campaignId,
    params.conceptId,
  );
  return {
    imageUrl: seedUrl,
    cached: Boolean(seedUrl),
    source: "cache",
  };
}
