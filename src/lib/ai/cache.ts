import { createHash } from "node:crypto";
import { getSupabaseWriteClient } from "@/lib/ai/client";
import { SimpleLruCache } from "@/lib/ai/optimizer";
import { isValidUuid } from "@/lib/ai/schemas";
import { BUCKETS } from "@/types/schema";

export const VOICEOVER_MODEL_ID = "eleven_multilingual_v2";
export const VOICEOVER_OUTPUT_FORMAT = "mp3_44100_128" as const;

export const PRESET_VOICES = {
  energetic: process.env.ELEVENLABS_VOICE_ENERGETIC?.trim() || "JBFqnCBsd6RMkjVDRZzb",
  calm: process.env.ELEVENLABS_VOICE_CALM?.trim() || "EXAVITQu4vr4xnSDxMaL",
  hype: process.env.ELEVENLABS_VOICE_HYPE?.trim() || "TX3LPaxmHKxFdv7VOQHJ",
  editorial: process.env.ELEVENLABS_VOICE_EDITORIAL?.trim() || "EXAVITQu4vr4xnSDxMaL",
} as const;

const ALLOWED_PRESET_IDS = new Set<string>(Object.values(PRESET_VOICES));
const voiceoverUrlMemoryCache = new SimpleLruCache<string, string>(128, 30 * 60 * 1000);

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
    .update(`${voiceId}:${VOICEOVER_MODEL_ID}:${normalizeVoiceoverText(text)}`)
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
