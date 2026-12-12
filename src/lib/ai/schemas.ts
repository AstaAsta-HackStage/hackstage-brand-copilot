import { z } from "zod";
import { isDemoSafe as isSharedDemoSafe } from "@/lib/demo";
import { DEMO_AGENCIES } from "@/lib/supabase/tenant";
import {
  AuditCategorySchema,
  AuditSeveritySchema,
  BriefExtractedSchema,
  NicheSchema,
  ScriptBeatSchema,
} from "@/types/schema";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function isKnownAgencyInput(value: string): boolean {
  return isValidUuid(value) || value in DEMO_AGENCIES;
}

function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return undefined;
}

type RequestLike = Request & {
  cookies?: { get(name: string): { value: string } | undefined };
};

export function readCookieFromRequest(
  req: RequestLike,
  name: string,
): string | undefined {
  const fromNext = req.cookies?.get(name)?.value;
  if (fromNext) return fromNext;
  return readCookieValue(req.headers?.get("cookie") ?? null, name);
}

export function isP3DemoSafe(req: RequestLike): boolean {
  if (process.env.DEMO_SAFE_MODE === "true" || process.env.DEMO_SAFE_MODE === "1") {
    return true;
  }
  if (req.headers?.get("x-demo-safe") === "1") {
    return true;
  }
  if (req.cookies && isSharedDemoSafe({ cookies: req.cookies, headers: req.headers })) {
    return true;
  }
  const cookieHeader = req.headers?.get("cookie") ?? null;
  if (
    readCookieValue(cookieHeader, "hs_demo_safe") === "1" ||
    readCookieValue(cookieHeader, "demoSafe") === "1"
  ) {
    return true;
  }
  try {
    const url = new URL(req.url);
    const param = url.searchParams.get("demoSafe");
    if (param === "1" || param === "true") {
      return true;
    }
  } catch {
  }
  return false;
}

export const MatchRouteInputSchema = z.object({
  agencyId: z
    .string()
    .min(1)
    .refine(isKnownAgencyInput, "agencyId must be a valid UUID or agency slug")
    .optional(),
  campaignId: z.string().optional(),
  brief: BriefExtractedSchema,
  budgetEur: z.number().finite().min(0).max(1_000_000),
  maxCreators: z.number().int().min(1).max(8).default(4),
  includeConcepts: z.boolean().default(true),
  persist: z.boolean().optional(),
});
export type MatchRouteInput = z.infer<typeof MatchRouteInputSchema>;

export const GeneratedCreatorConceptsSchema = z.object({
  concepts: z.array(
    z.object({
      creatorId: z.string(),
      title: z.string().min(1),
      hook0to3s: z.string().min(1),
      scriptBeats: z.array(ScriptBeatSchema).min(3).max(6),
      cta: z.string().min(1),
    }),
  ),
});
export type GeneratedCreatorConcepts = z.infer<typeof GeneratedCreatorConceptsSchema>;

export const AuditVideoRouteInputSchema = z.object({
  deliverableId: z.string().optional(),
  campaignId: z.string().optional(),
  videoUrl: z.string().trim().min(1).max(2048),
  brief: BriefExtractedSchema.optional(),
  durationSec: z.number().finite().positive().optional(),
});
export type AuditVideoRouteInput = z.infer<typeof AuditVideoRouteInputSchema>;

export const RawAuditModelOutputSchema = z.object({
  overallStatus: AuditSeveritySchema,
  anpcCompliant: z.boolean(),
  competitorsDetected: z.array(z.string()),
  briefScore: z.number(),
  markers: z.array(
    z.object({
      timestampSec: z.union([z.number(), z.string()]),
      category: AuditCategorySchema,
      severity: AuditSeveritySchema,
      label: z.string().min(1),
      fixSuggestion: z.string().min(1),
    }),
  ),
});
export type RawAuditModelOutput = z.infer<typeof RawAuditModelOutputSchema>;

export const VoiceoverRouteInputSchema = z.object({
  conceptId: z.string().min(1).max(120),
  text: z.string().trim().min(1).max(1200),
  voiceId: z.string().trim().min(1).optional(),
  voiceStyle: z.string().trim().min(1).optional(),
  campaignId: z.string().optional(),
  creatorId: z.string().optional(),
});
export type VoiceoverRouteInput = z.infer<typeof VoiceoverRouteInputSchema>;

export const ConceptImageRouteInputSchema = z.object({
  campaignId: z.string().optional(),
  creatorId: z.string().optional(),
  conceptId: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(1500).optional(),
  brandName: z.string().trim().min(1).max(200).optional(),
  title: z.string().trim().min(1).max(300).optional(),
  hook: z.string().trim().min(1).max(600).optional(),
  action: z.string().trim().min(1).max(600).optional(),
  niche: NicheSchema.optional(),
  speechText: z.string().trim().min(1).max(1200).optional(),
  brief: BriefExtractedSchema.optional(),
  concept: z
    .object({
      title: z.string().min(1),
      hook0to3s: z.string().optional(),
      scriptBeats: z.array(ScriptBeatSchema).optional(),
    })
    .optional(),
  creator: z
    .object({
      fullName: z.string().optional(),
      handle: z.string().optional(),
      niche: NicheSchema.optional(),
      tone: z.string().optional(),
    })
    .optional(),
});
export type ConceptImageRouteInput = z.infer<typeof ConceptImageRouteInputSchema>;

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Timeout after ${timeoutMs}ms (${label})`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

const liveAiWindows = new Map<string, { count: number; resetAt: number }>();

export function allowLiveAiCall(
  req: Request,
  bucket: "match" | "audit-video" | "voiceover" | "concept-image",
  maxPerWindow: number,
  windowMs = 10 * 60 * 1000,
): boolean {
  const forwarded = req.headers.get("x-forwarded-for");
  const firstHop = forwarded?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const clientIp = firstHop || realIp || "local";
  const key = `${bucket}:${clientIp}`;
  const now = Date.now();
  const existing = liveAiWindows.get(key);

  if (!existing || now >= existing.resetAt) {
    if (liveAiWindows.size >= 500) {
      const oldest = liveAiWindows.keys().next().value;
      if (oldest !== undefined) {
        liveAiWindows.delete(oldest);
      }
    }
    liveAiWindows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (existing.count >= maxPerWindow) {
    return false;
  }

  existing.count += 1;
  return true;
}

export function logP3(
  route: "match" | "audit-video" | "voiceover" | "concept-image",
  info: Record<string, string | number | boolean | undefined>,
): void {
  const fields = Object.entries(info)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(" ");
  console.log(`[P3][${route}] ${fields}`);
}
