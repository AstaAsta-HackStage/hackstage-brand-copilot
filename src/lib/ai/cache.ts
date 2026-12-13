import { createHash } from "node:crypto";
import { getElevenLabsClient, getSupabaseReadClient, getSupabaseWriteClient } from "@/lib/ai/client";
import { SimpleLruCache } from "@/lib/ai/optimizer";
import { isValidUuid, withTimeout } from "@/lib/ai/schemas";
import { HUMANIZED_CONCEPT_SCRIPTS, prepareTextForSpeech } from "@/lib/ai/speech";
import {
  MOCK_CONCEPTS_LUMINA,
  MOCK_CONCEPTS_TROTIX,
  MOCK_CONCEPTS_VOLTZ,
  MOCK_CREATORS,
} from "@/lib/mock-data";
import { BUCKETS, type Niche, type TikTokConcept } from "@/types/schema";

export const VOICEOVER_MODEL_ID = "eleven_v3";
export const VOICEOVER_FALLBACK_MODEL_ID = "eleven_multilingual_v2";
export const VOICEOVER_LANGUAGE_CODE = "ro";
export const VOICEOVER_OUTPUT_FORMAT = "mp3_44100_192" as const;

export const VOICEOVER_VOICE_SETTINGS = {
  stability: 0.0,
  similarityBoost: 0.75,
} as const;

export const VOICEOVER_EDITORIAL_SETTINGS = {
  stability: 0.5,
  similarityBoost: 0.75,
} as const;

const EDITORIAL_CONCEPT_IDS = new Set<string>([
  "concept-7",
  "concept-8",
  "concept-9",
  "concept-13",
  "concept-14",
  "concept-15",
]);

export function resolveVoiceSettingsForConcept(
  conceptId?: string,
  voiceStyle?: string,
  niche?: Niche,
  industry?: string,
): { stability: number; similarityBoost: number } {
  const style = (voiceStyle ?? "").toLowerCase();
  const ind = (industry ?? "").toLowerCase();
  if (
    (conceptId && EDITORIAL_CONCEPT_IDS.has(conceptId)) ||
    style.includes("calm") ||
    style.includes("beauty") ||
    style.includes("editorial") ||
    niche === "beauty_lifestyle" ||
    ind.includes("beauty") ||
    ind.includes("skincare") ||
    ind.includes("cosmetic")
  ) {
    return VOICEOVER_EDITORIAL_SETTINGS;
  }
  return VOICEOVER_VOICE_SETTINGS;
}

export const PRESET_VOICES = {
  energetic: process.env.ELEVENLABS_VOICE_ENERGETIC?.trim() || "JBFqnCBsd6RMkjVDRZzb",
  calm: process.env.ELEVENLABS_VOICE_CALM?.trim() || "EXAVITQu4vr4xnSDxMaL",
  hype: process.env.ELEVENLABS_VOICE_HYPE?.trim() || "bIHbv24MWmeRgasZH58o",
  editorial: process.env.ELEVENLABS_VOICE_EDITORIAL?.trim() || "XrExE9yKIg1WjnnlVkGX",
  playful: process.env.ELEVENLABS_VOICE_PLAYFUL?.trim() || "FGY2WhTYpPnrIDTdsKH5",
  narrator: process.env.ELEVENLABS_VOICE_NARRATOR?.trim() || "cjVigY5qzO86Huf0OWal",
} as const;

export type PresetVoiceKey = keyof typeof PRESET_VOICES;
export type CreatorGender = "female" | "male";

export const VOICE_GENDER_BY_KEY: Record<PresetVoiceKey, CreatorGender> = {
  playful: "female",
  editorial: "female",
  calm: "female",
  hype: "male",
  narrator: "male",
  energetic: "male",
};

const FEMALE_VOICE_KEYS: readonly PresetVoiceKey[] = ["playful", "editorial", "calm"];
const MALE_VOICE_KEYS: readonly PresetVoiceKey[] = ["hype", "narrator", "energetic"];

const ALLOWED_PRESET_IDS = new Set<string>(Object.values(PRESET_VOICES));
const voiceoverUrlMemoryCache = new SimpleLruCache<string, string>(128, 30 * 60 * 1000);
const creatorMetaCache = new SimpleLruCache<
  string,
  { fullName?: string; niche?: Niche }
>(128, 30 * 60 * 1000);

const CREATOR_VOICE_BY_ID: Record<string, PresetVoiceKey> = {
  "c0000000-0000-4000-8000-000000000001": "playful",
  "c0000000-0000-4000-8000-000000000002": "narrator",
  "c0000000-0000-4000-8000-000000000003": "playful",
  "c0000000-0000-4000-8000-000000000004": "narrator",
  "c0000000-0000-4000-8000-000000000005": "hype",
  "c0000000-0000-4000-8000-000000000006": "playful",
  "c0000000-0000-4000-8000-000000000007": "editorial",
  "c0000000-0000-4000-8000-000000000008": "hype",
  "c0000000-0000-4000-8000-000000000009": "calm",
  "c0000000-0000-4000-8000-000000000010": "editorial",
  "c0000000-0000-4000-8000-000000000011": "narrator",
  "c0000000-0000-4000-8000-000000000012": "energetic",
  "c0000000-0000-4000-8000-000000000013": "hype",
  "c0000000-0000-4000-8000-000000000014": "playful",
  "c0000000-0000-4000-8000-000000000015": "calm",
  "c0000000-0000-4000-8000-000000000016": "hype",
  "c0000000-0000-4000-8000-000000000017": "energetic",
  "c0000000-0000-4000-8000-000000000018": "narrator",
  "c0000000-0000-4000-8000-000000000019": "playful",
  "c0000000-0000-4000-8000-000000000020": "hype",
  "c0000000-0000-4000-8000-000000000021": "editorial",
  "c0000000-0000-4000-8000-000000000022": "energetic",
  "c0000000-0000-4000-8000-000000000023": "hype",
  "c0000000-0000-4000-8000-000000000024": "editorial",
  "c0000000-0000-4000-8000-000000000025": "narrator",
  "c0000000-0000-4000-8000-000000000026": "hype",
  "c0000000-0000-4000-8000-000000000027": "calm",
  "c0000000-0000-4000-8000-000000000028": "editorial",
  "c0000000-0000-4000-8000-000000000029": "narrator",
  "c0000000-0000-4000-8000-000000000030": "calm",
  "c0000000-0000-4000-8000-000000000031": "hype",
  "c0000000-0000-4000-8000-000000000032": "playful",
  "c0000000-0000-4000-8000-000000000033": "editorial",
  "c0000000-0000-4000-8000-000000000034": "calm",
  "c0000000-0000-4000-8000-000000000035": "playful",
  "c0000000-0000-4000-8000-000000000036": "narrator",
  "c0000000-0000-4000-8000-000000000037": "energetic",
  "c0000000-0000-4000-8000-000000000038": "playful",
  "c0000000-0000-4000-8000-000000000039": "hype",
  "c0000000-0000-4000-8000-000000000040": "calm",
};

const CREATOR_GENDER_BY_ID: Record<string, CreatorGender> = Object.fromEntries(
  Object.entries(CREATOR_VOICE_BY_ID).map(([id, key]) => [id, VOICE_GENDER_BY_KEY[key]]),
);

const MALE_NAMES_ENDING_IN_A = new Set([
  "luca",
  "mihnea",
  "toma",
  "horia",
  "mircea",
  "nicolae",
  "ilie",
  "costea",
  "sava",
  "badea",
  "nikita",
  "andrea",
  "matea",
]);

const FEMALE_NAMES_NOT_ENDING_IN_A = new Set([
  "iris",
  "carmen",
  "ingrid",
  "beatrice",
  "alice",
  "agnes",
  "denise",
  "ines",
  "noemi",
  "timea",
  "zoe",
]);

export function inferRomanianGender(fullName?: string): CreatorGender | null {
  const clean = (fullName ?? "").trim();
  if (!clean) return null;
  const firstToken = clean
    .split(/\s+/)[0]
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z-]/g, "");

  if (!firstToken) return null;
  const first = firstToken.split("-")[0];
  if (MALE_NAMES_ENDING_IN_A.has(first)) return "male";
  if (FEMALE_NAMES_NOT_ENDING_IN_A.has(first)) return "female";
  if (first.endsWith("a")) return "female";
  return "male";
}

export function resolveCreatorGender(params: {
  creatorId?: string;
  creatorName?: string;
}): CreatorGender | null {
  if (params.creatorId) {
    const mapped = CREATOR_GENDER_BY_ID[params.creatorId];
    if (mapped) return mapped;
    const mockCreator = MOCK_CREATORS.find((c) => c.id === params.creatorId);
    if (mockCreator) {
      const inferred = inferRomanianGender(mockCreator.fullName);
      if (inferred) return inferred;
    }
  }
  return inferRomanianGender(params.creatorName);
}

const NICHE_VOICE_BY_GENDER: Record<CreatorGender, Record<Niche, PresetVoiceKey>> = {
  female: {
    music: "playful",
    comedy: "playful",
    gaming_tech: "playful",
    fitness_sports: "editorial",
    beauty_lifestyle: "calm",
    food_street: "playful",
  },
  male: {
    music: "energetic",
    comedy: "narrator",
    gaming_tech: "hype",
    fitness_sports: "hype",
    beauty_lifestyle: "narrator",
    food_street: "energetic",
  },
};

function styleToPresetKey(voiceStyle?: string): PresetVoiceKey {
  const style = (voiceStyle ?? "").toLowerCase();
  if (style.includes("calm") || style.includes("beauty") || style.includes("soft")) {
    return "calm";
  }
  if (style.includes("hype") || style.includes("gaming") || style.includes("fast")) {
    return "hype";
  }
  if (style.includes("editorial") || style.includes("brand")) {
    return "editorial";
  }
  if (style.includes("playful") || style.includes("music") || style.includes("gen-z")) {
    return "playful";
  }
  if (style.includes("narrator") || style.includes("street") || style.includes("comedy")) {
    return "narrator";
  }
  return "energetic";
}

export function resolvePresetVoiceId(voiceId?: string, voiceStyle?: string): string {
  if (voiceId && ALLOWED_PRESET_IDS.has(voiceId)) {
    return voiceId;
  }
  return PRESET_VOICES[styleToPresetKey(voiceStyle)];
}

export function getVoiceFallbackChain(
  voiceId: string,
  gender?: CreatorGender | null,
): string[] {
  const detectedGender =
    gender ??
    (Object.entries(PRESET_VOICES).find(([, id]) => id === voiceId)?.[0] as
      | PresetVoiceKey
      | undefined
      ? VOICE_GENDER_BY_KEY[
          Object.entries(PRESET_VOICES).find(([, id]) => id === voiceId)![0] as PresetVoiceKey
        ]
      : null);

  if (!detectedGender) {
    return voiceId === PRESET_VOICES.energetic
      ? [voiceId]
      : [voiceId, PRESET_VOICES.energetic];
  }

  const sameGenderPool = (
    detectedGender === "female" ? FEMALE_VOICE_KEYS : MALE_VOICE_KEYS
  ).map((k) => PRESET_VOICES[k]);

  return [voiceId, ...sameGenderPool.filter((id) => id !== voiceId)];
}

export function resolveVoiceForCreator(params: {
  voiceId?: string;
  voiceStyle?: string;
  creatorId?: string;
  creatorName?: string;
  niche?: Niche;
}): string {
  if (params.voiceId && ALLOWED_PRESET_IDS.has(params.voiceId)) {
    return params.voiceId;
  }

  const gender = resolveCreatorGender({
    creatorId: params.creatorId,
    creatorName: params.creatorName,
  });

  if (params.creatorId) {
    const directKey = CREATOR_VOICE_BY_ID[params.creatorId];
    if (directKey) {
      if (params.voiceStyle) {
        const styleKey = styleToPresetKey(params.voiceStyle);
        if (VOICE_GENDER_BY_KEY[styleKey] === VOICE_GENDER_BY_KEY[directKey]) {
          return PRESET_VOICES[styleKey];
        }
      }
      return PRESET_VOICES[directKey];
    }

    const mockCreator = MOCK_CREATORS.find((c) => c.id === params.creatorId);
    const resolvedNiche = params.niche ?? mockCreator?.niche;
    if (gender && resolvedNiche) {
      return PRESET_VOICES[NICHE_VOICE_BY_GENDER[gender][resolvedNiche]];
    }

    if (gender) {
      const pool = gender === "female" ? FEMALE_VOICE_KEYS : MALE_VOICE_KEYS;
      const hash = createHash("sha256").update(params.creatorId).digest();
      const index = hash.readUInt32BE(0) % pool.length;
      return PRESET_VOICES[pool[index]];
    }

    if (params.voiceStyle) {
      return resolvePresetVoiceId(undefined, params.voiceStyle);
    }

    const presetPool = Object.values(PRESET_VOICES);
    const hash = createHash("sha256").update(params.creatorId).digest();
    const index = hash.readUInt32BE(0) % presetPool.length;
    return presetPool[index];
  }

  if (gender) {
    if (params.niche) {
      return PRESET_VOICES[NICHE_VOICE_BY_GENDER[gender][params.niche]];
    }
    const pool = gender === "female" ? FEMALE_VOICE_KEYS : MALE_VOICE_KEYS;
    return PRESET_VOICES[pool[0]];
  }

  if (params.voiceStyle) {
    return resolvePresetVoiceId(undefined, params.voiceStyle);
  }

  return PRESET_VOICES.energetic;
}

export function normalizeVoiceoverText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

export function truncateVoiceoverText(text: string, maxChars = 450): string {
  const normalized = normalizeVoiceoverText(text);
  if (normalized.length <= maxChars) return normalized;

  const slice = normalized.slice(0, maxChars);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf("."),
    slice.lastIndexOf("!"),
    slice.lastIndexOf("?"),
  );
  if (lastSentenceEnd >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > 0) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice.trim();
}

export function buildVoiceoverStoragePath(
  conceptId: string,
  voiceId: string,
  text: string,
): string {
  const safeConceptId =
    conceptId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "concept";
  const digest = createHash("sha256")
    .update(
      `v3h:${voiceId}:${VOICEOVER_MODEL_ID}:${VOICEOVER_OUTPUT_FORMAT}:${normalizeVoiceoverText(text)}`,
    )
    .digest("hex")
    .slice(0, 16);
  return `${safeConceptId}/${digest}.mp3`;
}

export function getVoiceoverPublicUrl(storagePath: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  return `${baseUrl}/storage/v1/object/public/${BUCKETS.voiceovers}/${storagePath}`;
}

export async function checkVoiceoverCache(storagePath: string): Promise<string | null> {
  const memHit = voiceoverUrlMemoryCache.get(storagePath);
  if (memHit) return memHit;

  const publicUrl = getVoiceoverPublicUrl(storagePath);
  if (!publicUrl) return null;

  try {
    const res = await fetch(publicUrl, {
      method: "HEAD",
      redirect: "error",
      signal: AbortSignal.timeout(3_000),
    });
    if (res.ok) {
      voiceoverUrlMemoryCache.set(storagePath, publicUrl);
      return publicUrl;
    }
  } catch {
  }
  return null;
}

export async function streamToBuffer(
  stream: ReadableStream<Uint8Array> | AsyncIterable<Uint8Array>,
): Promise<Buffer> {
  if (typeof (stream as ReadableStream<Uint8Array>).getReader === "function") {
    const reader = (stream as ReadableStream<Uint8Array>).getReader();
    const chunks: Buffer[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  }

  const chunks: Buffer[] = [];
  for await (const chunk of stream as AsyncIterable<Uint8Array>) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function uploadVoiceoverToStorage(
  storagePath: string,
  audioBuffer: Buffer,
): Promise<string | null> {
  const db = getSupabaseWriteClient();
  if (!db) return null;

  try {
    const { error } = await db.storage
      .from(BUCKETS.voiceovers)
      .upload(storagePath, audioBuffer, {
        contentType: "audio/mpeg",
        cacheControl: "31536000",
        upsert: true,
      });
    if (error) return null;

    const { data } = db.storage.from(BUCKETS.voiceovers).getPublicUrl(storagePath);
    const url = data?.publicUrl || getVoiceoverPublicUrl(storagePath);
    if (url) {
      voiceoverUrlMemoryCache.set(storagePath, url);
    }
    return url;
  } catch {
    return null;
  }
}

const conceptRowUpdateQueue = new Map<string, Promise<void>>();

export function enqueueConceptRowUpdate(
  key: string,
  task: () => Promise<void>,
): Promise<void> {
  const prev = conceptRowUpdateQueue.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  conceptRowUpdateQueue.set(key, next);
  return next.finally(() => {
    if (conceptRowUpdateQueue.get(key) === next) {
      conceptRowUpdateQueue.delete(key);
    }
  });
}

export async function syncConceptAudioUrl(
  campaignId: string | undefined,
  creatorId: string | undefined,
  conceptId: string,
  audioUrl: string,
): Promise<void> {
  if (!isValidUuid(campaignId) || !isValidUuid(creatorId) || !audioUrl) return;
  const db = getSupabaseWriteClient();
  if (!db) return;

  await enqueueConceptRowUpdate(`${campaignId}:${creatorId}`, async () => {
    try {
      const { data, error } = await db
        .from("campaign_creators")
        .select("id, concepts_json")
        .eq("campaign_id", campaignId)
        .eq("creator_id", creatorId)
        .maybeSingle();

      if (error || !data || !Array.isArray(data.concepts_json)) return;

      let changed = false;
      const updatedConcepts = data.concepts_json.map((item) => {
        if (
          item &&
          typeof item === "object" &&
          "id" in item &&
          (item as { id?: unknown }).id === conceptId
        ) {
          changed = true;
          return { ...(item as Record<string, unknown>), audioUrl };
        }
        return item;
      });

      if (changed) {
        await db
          .from("campaign_creators")
          .update({ concepts_json: updatedConcepts })
          .eq("id", data.id);
      }
    } catch {
    }
  });
}

type SeedVoiceoverEntry = {
  conceptId: string;
  creatorId: string;
  rawText: string;
};

function buildSeedVoiceoverMap(): Map<string, SeedVoiceoverEntry> {
  const entries = new Map<string, SeedVoiceoverEntry>();
  const allSeeded: TikTokConcept[] = [
    ...MOCK_CONCEPTS_VOLTZ,
    ...MOCK_CONCEPTS_LUMINA,
    ...MOCK_CONCEPTS_TROTIX,
  ];
  for (const concept of allSeeded) {
    entries.set(concept.id, {
      conceptId: concept.id,
      creatorId: concept.creatorId,
      rawText: `${concept.hook0to3s} ${concept.scriptBeats.map((b) => b.voiceover).join(" ")}`,
    });
  }

  const pitchFallbacks: SeedVoiceoverEntry[] = [
    {
      conceptId: "concept-voltz-mara-1",
      creatorId: "c0000000-0000-4000-8000-000000000001",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-mara-1"],
    },
    {
      conceptId: "concept-voltz-tudor-1",
      creatorId: "c0000000-0000-4000-8000-000000000002",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-tudor-1"],
    },
    {
      conceptId: "concept-voltz-anca-1",
      creatorId: "c0000000-0000-4000-8000-000000000003",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-anca-1"],
    },
    {
      conceptId: "concept-voltz-rares-1",
      creatorId: "c0000000-0000-4000-8000-000000000004",
      rawText: HUMANIZED_CONCEPT_SCRIPTS["concept-voltz-rares-1"],
    },
  ];
  for (const fallbackEntry of pitchFallbacks) {
    entries.set(fallbackEntry.conceptId, fallbackEntry);
  }
  return entries;
}

const SEED_VOICEOVER_BY_CONCEPT_ID = buildSeedVoiceoverMap();

export async function getPrewarmedFallbackVoiceoverUrl(
  _creatorId?: string,
  conceptId?: string,
): Promise<string> {
  if (!conceptId) return "";
  const seeded = SEED_VOICEOVER_BY_CONCEPT_ID.get(conceptId);
  if (!seeded) return "";

  const cleanText = truncateVoiceoverText(
    prepareTextForSpeech(seeded.rawText, seeded.conceptId),
    450,
  );
  const voiceId = resolveVoiceForCreator({ creatorId: seeded.creatorId });
  const storagePath = buildVoiceoverStoragePath(seeded.conceptId, voiceId, cleanText);
  const url = await checkVoiceoverCache(storagePath);
  return url ?? "";
}

async function lookupCreatorMetaFromDb(
  creatorId: string,
): Promise<{ fullName?: string; niche?: Niche } | null> {
  if (!isValidUuid(creatorId) || CREATOR_VOICE_BY_ID[creatorId]) {
    return null;
  }
  const cached = creatorMetaCache.get(creatorId);
  if (cached) return cached;

  const db = getSupabaseReadClient();
  if (!db) return null;

  try {
    const { data, error } = await db
      .from("creators")
      .select("full_name, niche")
      .eq("id", creatorId)
      .maybeSingle();
    if (error || !data) return null;
    const meta = {
      fullName: typeof data.full_name === "string" ? data.full_name : undefined,
      niche: typeof data.niche === "string" ? (data.niche as Niche) : undefined,
    };
    creatorMetaCache.set(creatorId, meta);
    return meta;
  } catch {
    return null;
  }
}

export async function synthesizeAndCacheVoiceover(params: {
  conceptId: string;
  text: string;
  campaignId?: string;
  creatorId?: string;
  creatorName?: string;
  niche?: Niche;
  industry?: string;
  voiceId?: string;
  voiceStyle?: string;
  allowLive: boolean;
  syncDb?: boolean;
  acquireLiveSlot?: () => (() => void) | null;
}): Promise<{
  audioUrl: string;
  cached: boolean;
  source: "live" | "cache";
  voiceId: string;
}> {
  let creatorName = params.creatorName;
  let niche = params.niche;
  if (params.creatorId && (!creatorName || !niche) && !CREATOR_VOICE_BY_ID[params.creatorId]) {
    const dbMeta = await lookupCreatorMetaFromDb(params.creatorId);
    if (dbMeta) {
      creatorName = creatorName ?? dbMeta.fullName;
      niche = niche ?? dbMeta.niche;
    }
  }

  const voiceId = resolveVoiceForCreator({
    voiceId: params.voiceId,
    voiceStyle: params.voiceStyle,
    creatorId: params.creatorId,
    creatorName,
    niche,
  });

  const cleanText = truncateVoiceoverText(
    prepareTextForSpeech(params.text, params.conceptId),
    450,
  );
  const storagePath = buildVoiceoverStoragePath(params.conceptId, voiceId, cleanText);
  const shouldSyncDb = params.syncDb !== false;

  const cachedUrl = await checkVoiceoverCache(storagePath);
  if (cachedUrl) {
    if (shouldSyncDb && params.campaignId && params.creatorId) {
      await syncConceptAudioUrl(
        params.campaignId,
        params.creatorId,
        params.conceptId,
        cachedUrl,
      );
    }
    return {
      audioUrl: cachedUrl,
      cached: true,
      source: "cache",
      voiceId,
    };
  }

  const elevenLabs = getElevenLabsClient();
  const releaseSlot =
    params.allowLive && elevenLabs
      ? params.acquireLiveSlot
        ? params.acquireLiveSlot()
        : () => undefined
      : null;

  if (!releaseSlot || !elevenLabs) {
    const fallbackUrl = await getPrewarmedFallbackVoiceoverUrl(
      params.creatorId,
      params.conceptId,
    );
    return {
      audioUrl: fallbackUrl,
      cached: Boolean(fallbackUrl),
      source: "cache",
      voiceId,
    };
  }

  const gender = resolveCreatorGender({
    creatorId: params.creatorId,
    creatorName,
  });
  const voiceCandidates = getVoiceFallbackChain(voiceId, gender);
  const voiceSettings = resolveVoiceSettingsForConcept(
    params.conceptId,
    params.voiceStyle,
    niche,
    params.industry,
  );
  const modelCandidates = [VOICEOVER_MODEL_ID, VOICEOVER_FALLBACK_MODEL_ID];

  let audioUrl = "";
  let source: "live" | "cache" = "live";

  try {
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
              : buildVoiceoverStoragePath(params.conceptId, activeVoiceId, cleanText);
          const uploadedUrl = await uploadVoiceoverToStorage(activePath, audioBuffer);

          if (uploadedUrl) {
            audioUrl = uploadedUrl;
            if (shouldSyncDb) {
              await syncConceptAudioUrl(
                params.campaignId,
                params.creatorId,
                params.conceptId,
                uploadedUrl,
              );
            }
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
  } finally {
    releaseSlot();
  }

  if (!audioUrl) {
    audioUrl = await getPrewarmedFallbackVoiceoverUrl(params.creatorId, params.conceptId);
    source = "cache";
  }

  return {
    audioUrl,
    cached: source === "cache" && Boolean(audioUrl),
    source,
    voiceId,
  };
}
