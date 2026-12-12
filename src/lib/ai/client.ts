import { GoogleGenAI } from "@google/genai";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedGemini: GoogleGenAI | null | undefined;
let cachedGeminiKey: string | undefined;

let cachedElevenLabs: ElevenLabsClient | null | undefined;
let cachedElevenLabsKey: string | undefined;

let cachedReadSupabase: SupabaseClient | null | undefined;
let cachedReadKey: string | undefined;

let cachedWriteSupabase: SupabaseClient | null | undefined;
let cachedWriteKey: string | undefined;

const SUPABASE_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const;

function dedupeModels(models: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const model of models) {
    const trimmed = model?.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function getAuditModelChain(): string[] {
  return dedupeModels([
    process.env.GEMINI_AUDIT_MODEL,
    "gemini-4-hydrogen",
  ]);
}

export function getConceptsModelChain(): string[] {
  return dedupeModels([
    process.env.GEMINI_CONCEPTS_MODEL,
    "gemini-4-hydrogen",
  ]);
}

export function getConceptImageModel(): string {
  return process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image";
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedGemini !== undefined && cachedGeminiKey === apiKey) {
    return cachedGemini;
  }
  cachedGeminiKey = apiKey;
  cachedGemini = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 50_000 },
  });
  return cachedGemini;
}

export function getElevenLabsClient(): ElevenLabsClient | null {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedElevenLabs !== undefined && cachedElevenLabsKey === apiKey) {
    return cachedElevenLabs;
  }
  cachedElevenLabsKey = apiKey;
  cachedElevenLabs = new ElevenLabsClient({ apiKey });
  return cachedElevenLabs;
}

export function getSupabaseReadClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  const cacheTag = `${url}|${key}`;
  if (cachedReadSupabase !== undefined && cachedReadKey === cacheTag) {
    return cachedReadSupabase;
  }
  cachedReadKey = cacheTag;
  cachedReadSupabase = createClient(url, key, SUPABASE_OPTIONS);
  return cachedReadSupabase;
}

export function getSupabaseWriteClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  const cacheTag = `${url}|${key}`;
  if (cachedWriteSupabase !== undefined && cachedWriteKey === cacheTag) {
    return cachedWriteSupabase;
  }
  cachedWriteKey = cacheTag;
  cachedWriteSupabase = createClient(url, key, SUPABASE_OPTIONS);
  return cachedWriteSupabase;
}
