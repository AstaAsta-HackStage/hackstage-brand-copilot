import { createHash } from "node:crypto";
import { getSupabaseWriteClient } from "@/lib/ai/client";
import { SimpleLruCache } from "@/lib/ai/optimizer";
import { isValidUuid } from "@/lib/ai/schemas";
import { prepareTextForSpeech } from "@/lib/ai/speech";
import {
  MOCK_CONCEPTS_LUMINA,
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
): { stability: number; similarityBoost: number } {
  const style = (voiceStyle ?? "").toLowerCase();
  if (
    (conceptId && EDITORIAL_CONCEPT_IDS.has(conceptId)) ||
    style.includes("calm") ||
    style.includes("beauty") ||
    style.includes("editorial")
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

const ALLOWED_PRESET_IDS = new Set<string>(Object.values(PRESET_VOICES));
const voiceoverUrlMemoryCache = new SimpleLruCache<string, string>(128, 30 * 60 * 1000);

const CREATOR_VOICE_BY_ID: Record<string, keyof typeof PRESET_VOICES> = {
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
};

const NICHE_VOICE_MAP: Record<Niche, keyof typeof PRESET_VOICES> = {
  music: "playful",
  comedy: "narrator",
  gaming_tech: "hype",
  fitness_sports: "editorial",
  beauty_lifestyle: "calm",
  food_street: "energetic",
};

export function resolvePresetVoiceId(voiceId?: string, voiceStyle?: string): string {
  if (voiceId && ALLOWED_PRESET_IDS.has(voiceId)) {
    return voiceId;
  }
  const style = (voiceStyle ?? "").toLowerCase();
  if (style.includes("calm") || style.includes("beauty") || style.includes("soft")) {
    return PRESET_VOICES.calm;
  }
  if (style.includes("hype") || style.includes("gaming") || style.includes("fast")) {
    return PRESET_VOICES.hype;
  }
  if (style.includes("editorial") || style.includes("brand")) {
    return PRESET_VOICES.editorial;
  }
  if (style.includes("playful") || style.includes("music") || style.includes("gen-z")) {
    return PRESET_VOICES.playful;
  }
  if (style.includes("narrator") || style.includes("street") || style.includes("comedy")) {
    return PRESET_VOICES.narrator;
  }
  return PRESET_VOICES.energetic;
}

export function resolveVoiceForCreator(params: {
  voiceId?: string;
  voiceStyle?: string;
  creatorId?: string;
}): string {
  if (params.voiceId && ALLOWED_PRESET_IDS.has(params.voiceId)) {
    return params.voiceId;
  }
  if (params.voiceStyle) {
    return resolvePresetVoiceId(undefined, params.voiceStyle);
  }
  if (params.creatorId) {
    const direct = CREATOR_VOICE_BY_ID[params.creatorId];
    if (direct) {
      return PRESET_VOICES[direct];
    }
    const creator = MOCK_CREATORS.find((c) => c.id === params.creatorId);
    if (creator) {
      return PRESET_VOICES[NICHE_VOICE_MAP[creator.niche]];
    }
    const presetPool = Object.values(PRESET_VOICES);
    const hash = createHash("sha256").update(params.creatorId).digest();
    const index = hash.readUInt32BE(0) % presetPool.length;
    return presetPool[index];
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

export async function syncConceptAudioUrl(
  campaignId: string | undefined,
  creatorId: string | undefined,
  conceptId: string,
  audioUrl: string,
): Promise<void> {
  if (!isValidUuid(campaignId) || !isValidUuid(creatorId) || !audioUrl) return;
  const db = getSupabaseWriteClient();
  if (!db) return;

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
}

export async function getPrewarmedFallbackVoiceoverUrl(
  creatorId?: string,
  conceptId?: string,
): Promise<string> {
  const allSeeded = [...MOCK_CONCEPTS_VOLTZ, ...MOCK_CONCEPTS_LUMINA];
  const candidates: TikTokConcept[] = [];
  const seenIds = new Set<string>();

  const pushCandidate = (concept: TikTokConcept | undefined) => {
    if (!concept || seenIds.has(concept.id)) return;
    seenIds.add(concept.id);
    candidates.push(concept);
  };

  if (conceptId) {
    pushCandidate(allSeeded.find((c) => c.id === conceptId));
  }
  if (creatorId) {
    pushCandidate(allSeeded.find((c) => c.creatorId === creatorId));
  }
  pushCandidate(allSeeded[0]);

  for (const candidate of candidates.slice(0, 3)) {
    const rawText = `${candidate.hook0to3s} ${candidate.scriptBeats.map((b) => b.voiceover).join(" ")}`;
    const cleanText = truncateVoiceoverText(
      prepareTextForSpeech(rawText, candidate.id),
      450,
    );
    const voiceId = resolveVoiceForCreator({ creatorId: candidate.creatorId });
    const storagePath = buildVoiceoverStoragePath(candidate.id, voiceId, cleanText);
    const url = await checkVoiceoverCache(storagePath);
    if (url) {
      return url;
    }
  }

  return "";
}
