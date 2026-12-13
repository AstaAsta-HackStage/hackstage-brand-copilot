import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ThinkingLevel, type ThinkingConfig } from "@google/genai";
import { getAuditModelChain, getGeminiClient } from "@/lib/ai/client";
import { SimpleLruCache } from "@/lib/ai/optimizer";
import {
  RawAuditModelOutputSchema,
  toGeminiJsonSchema,
  withTimeout,
  type RawAuditModelOutput,
} from "@/lib/ai/schemas";
import {
  BUCKETS,
  MAX_VIDEO_BYTES,
  VideoAuditReportSchema,
  type AuditSeverity,
  type BriefExtracted,
  type VideoAuditMarker,
  type VideoAuditReport,
} from "@/types/schema";

const INLINE_VIDEO_LIMIT_BYTES = 18 * 1024 * 1024;
const auditResultCache = new SimpleLruCache<
  string,
  { report: VideoAuditReport; model: string }
>(32, 15 * 60 * 1000);

export class PayloadTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

export class InvalidVideoUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidVideoUrlError";
  }
}

export type ValidatedVideoSource =
  | { kind: "demo"; demoFileName: string }
  | { kind: "storage"; normalizedUrl: string };

export function parseTimestampSec(value: number | string, durationSec?: number): number {
  let seconds = 0;
  if (typeof value === "number") {
    seconds = Number.isFinite(value) ? value : 0;
  } else {
    const trimmed = value.trim().replace(/s$/i, "");
    if (trimmed.includes(":")) {
      const parts = trimmed.split(":").map((part) => Number(part));
      if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
        if (parts.length === 2) {
          seconds = parts[0] * 60 + parts[1];
        } else if (parts.length === 3) {
          seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
        }
      }
    } else {
      const parsed = Number(trimmed);
      seconds = Number.isFinite(parsed) ? parsed : 0;
    }
  }

  let clamped = Math.max(0, seconds);
  if (typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0) {
    clamped = Math.min(clamped, durationSec);
  }
  return Math.round(clamped * 10) / 10;
}

export function detectVideoMimeType(
  contentType: string | null | undefined,
  sourceHint: string,
): "video/mp4" | "video/quicktime" {
  const normalizedType = (contentType ?? "").toLowerCase();
  const normalizedHint = sourceHint.toLowerCase().split("?")[0];
  if (normalizedType.includes("quicktime") || normalizedHint.endsWith(".mov")) {
    return "video/quicktime";
  }
  return "video/mp4";
}

function isOwnBrandAlias(detected: string, brandName: string): boolean {
  const cleanDetected = detected.trim().toLowerCase();
  const cleanBrand = brandName.trim().toLowerCase();
  if (!cleanDetected || !cleanBrand) return false;
  if (cleanDetected.includes(cleanBrand) || cleanBrand.includes(cleanDetected)) {
    return true;
  }
  if (cleanBrand.includes("voltz") && cleanDetected.includes("voltpulse")) {
    return true;
  }
  return false;
}

export function enforceAuditRules(
  raw: RawAuditModelOutput,
  durationSec?: number,
  brandName?: string,
): VideoAuditReport {
  const seenCompetitors = new Set<string>();
  const competitorsDetected: string[] = [];
  for (const brand of raw.competitorsDetected) {
    const clean = brand.trim();
    const key = clean.toLowerCase();
    if (clean && (!brandName || !isOwnBrandAlias(clean, brandName)) && !seenCompetitors.has(key)) {
      seenCompetitors.add(key);
      competitorsDetected.push(clean);
    }
  }

  const markers: VideoAuditMarker[] = raw.markers
    .filter(
      (marker) =>
        !(
          marker.category === "competitor" &&
          brandName &&
          isOwnBrandAlias(marker.label, brandName)
        ),
    )
    .map((marker) => ({
      timestampSec: parseTimestampSec(marker.timestampSec, durationSec),
      category: marker.category,
      severity: marker.severity,
      label: marker.label.trim(),
      fixSuggestion: marker.fixSuggestion.trim(),
    }));

  if (!raw.anpcCompliant) {
    const hasAnpcFail = markers.some(
      (m) => m.category === "anpc" && m.severity === "fail",
    );
    if (!hasAnpcFail) {
      markers.push({
        timestampSec: 0,
        category: "anpc",
        severity: "fail",
        label: "Lipsește marcajul obligatoriu #ad / #parteneriat (ANPC)",
        fixSuggestion:
          "Adaugă overlay vizibil „#ad #parteneriat” în primele 3 secunde și în descrierea clipului.",
      });
    }
  }

  if (competitorsDetected.length > 0) {
    const hasCompetitorFail = markers.some(
      (m) => m.category === "competitor" && m.severity === "fail",
    );
    if (!hasCompetitorFail) {
      markers.push({
        timestampSec: 0,
        category: "competitor",
        severity: "fail",
        label: `Brand concurent detectat: ${competitorsDetected.join(", ")}`,
        fixSuggestion:
          "Elimină sau refilmează cadrul fără produsul concurent vizibil.",
      });
    }
  }

  markers.sort((a, b) => a.timestampSec - b.timestampSec);

  const failCount = markers.filter((m) => m.severity === "fail").length;
  const warnCount = markers.filter((m) => m.severity === "warning").length;

  let overallStatus: AuditSeverity = "pass";
  if (!raw.anpcCompliant || competitorsDetected.length > 0 || failCount > 0) {
    overallStatus = "fail";
  } else if (warnCount > 0) {
    overallStatus = "warning";
  }

  const rawScore = Number.isFinite(raw.briefScore) ? Math.round(raw.briefScore) : 50;
  let briefScore: number;
  if (overallStatus === "fail") {
    const cap = Math.max(15, 70 - failCount * 15 - warnCount * 5);
    briefScore = Math.max(0, Math.min(rawScore, cap));
  } else if (overallStatus === "warning") {
    briefScore = Math.max(40, Math.min(rawScore, 89));
  } else {
    briefScore = Math.max(80, Math.min(100, rawScore));
  }

  return VideoAuditReportSchema.parse({
    overallStatus,
    anpcCompliant: raw.anpcCompliant,
    competitorsDetected,
    briefScore,
    markers,
  });
}

export function isAllowedVideoFile(
  mimeType: string | null | undefined,
  fileName: string,
): boolean {
  const normalizedType = (mimeType ?? "").toLowerCase().split(";")[0].trim();
  const normalizedName = fileName.toLowerCase().split("?")[0].trim();
  if (normalizedType === "video/mp4" || normalizedType === "video/quicktime") {
    return true;
  }
  if (
    (!normalizedType || normalizedType === "application/octet-stream") &&
    (normalizedName.endsWith(".mp4") || normalizedName.endsWith(".mov"))
  ) {
    return true;
  }
  return false;
}

export function validateAllowedVideoUrl(rawUrl: string): ValidatedVideoSource | null {
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.length > 2048 ||
    /[\x00-\x1f\x7f]/.test(trimmed) ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    /%2e|%5c|%00/i.test(trimmed)
  ) {
    return null;
  }

  if (trimmed.startsWith("/")) {
    if (!trimmed.startsWith("/demo-samples/") || trimmed.startsWith("//")) {
      return null;
    }
    if (trimmed.includes("?") || trimmed.includes("#")) {
      return null;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(trimmed);
    } catch {
      return null;
    }
    if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\0")) {
      return null;
    }
    if (!/\.(mp4|mov)$/i.test(decoded)) {
      return null;
    }
    const demoRoot = path.resolve(process.cwd(), "public", "demo-samples");
    const relative = decoded.replace(/^\/demo-samples\//, "");
    if (!relative) {
      return null;
    }
    const resolvedPath = path.resolve(demoRoot, relative);
    if (!resolvedPath.startsWith(`${demoRoot}${path.sep}`)) {
      return null;
    }
    const demoFileName = path.relative(demoRoot, resolvedPath);
    if (!demoFileName || demoFileName.startsWith("..") || path.isAbsolute(demoFileName)) {
      return null;
    }
    return { kind: "demo", demoFileName };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!supabaseUrl) {
    return null;
  }

  let base: URL;
  let target: URL;
  try {
    base = new URL(supabaseUrl);
    target = new URL(trimmed);
  } catch {
    return null;
  }

  const allowedProtocol =
    target.protocol === "https:" ||
    (target.protocol === "http:" && target.protocol === base.protocol);
  if (!allowedProtocol) {
    return null;
  }
  if (target.origin !== base.origin) {
    return null;
  }
  if (target.username !== "" || target.password !== "") {
    return null;
  }
  if (target.search !== "" || target.hash !== "") {
    return null;
  }

  const requiredPrefix = `/storage/v1/object/public/${BUCKETS.deliverables}/`;
  if (
    !target.pathname.startsWith(requiredPrefix) ||
    target.pathname.length <= requiredPrefix.length
  ) {
    return null;
  }

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(target.pathname);
  } catch {
    return null;
  }
  if (
    decodedPathname.includes("..") ||
    decodedPathname.includes("\\") ||
    decodedPathname.includes("\0")
  ) {
    return null;
  }

  return { kind: "storage", normalizedUrl: target.href };
}

async function readResponseWithLimit(
  response: Response,
  maxBytes: number,
): Promise<Buffer> {
  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new PayloadTooLargeError("Videoclipul depășește limita de 30 MB.");
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new PayloadTooLargeError("Videoclipul depășește limita de 30 MB.");
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks, totalBytes);
}

export async function loadVideoBuffer(
  videoUrl: string,
): Promise<{ buffer: Buffer; mimeType: "video/mp4" | "video/quicktime" } | null> {
  const validated = validateAllowedVideoUrl(videoUrl);
  if (!validated) {
    throw new InvalidVideoUrlError(
      `URL-ul video trebuie să fie din bucket-ul ${BUCKETS.deliverables} sau /demo-samples/.`,
    );
  }

  if (validated.kind === "demo") {
    try {
      const demoFilePath = path.join(
        process.cwd(),
        "public",
        "demo-samples",
        validated.demoFileName,
      );
      const buffer = await readFile(demoFilePath);
      if (buffer.byteLength === 0) {
        return null;
      }
      if (buffer.byteLength > MAX_VIDEO_BYTES) {
        throw new PayloadTooLargeError("Videoclipul depășește limita de 30 MB.");
      }
      return {
        buffer,
        mimeType: detectVideoMimeType(undefined, validated.demoFileName),
      };
    } catch (err) {
      if (err instanceof PayloadTooLargeError) throw err;
      return null;
    }
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(validated.normalizedUrl, {
        redirect: "error",
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        return null;
      }

      const responseType = (response.headers.get("content-type") ?? "")
        .toLowerCase()
        .split(";")[0]
        .trim();
      if (
        responseType &&
        responseType !== "video/mp4" &&
        responseType !== "video/quicktime" &&
        responseType !== "application/octet-stream"
      ) {
        return null;
      }

      const contentLength = Number(response.headers.get("content-length") ?? "0");
      if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) {
        throw new PayloadTooLargeError("Video exceeds 30 MB limit");
      }

      const buffer = await readResponseWithLimit(response, MAX_VIDEO_BYTES);
      if (buffer.byteLength === 0) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        return null;
      }

      return {
        buffer,
        mimeType: detectVideoMimeType(response.headers.get("content-type"), validated.normalizedUrl),
      };
    } catch (err) {
      if (err instanceof PayloadTooLargeError) throw err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      return null;
    }
  }
  return null;
}

function buildAuditPrompt(brief: BriefExtracted): string {
  const brandAliases = brief.brandName.toLowerCase().includes("voltz")
    ? "VOLTZ Energy / VOLTZ Zero / VoltPulse Zero (toate aceste variante reprezintă același produs oficial al clientului, NU un concurent)"
    : brief.brandName;

  return [
    "Ești un auditor legal ANPC & brand safety pentru campanii video TikTok/Reels în România.",
    `Brand client oficial: ${brandAliases} (${brief.industry}).`,
    `Obiectiv campanie: ${brief.objective}`,
    `Mesaje orientative din brief: ${brief.mandatoryMessages.join(" | ")}`,
    `Subiecte strict interzise: ${brief.forbiddenTopics.join(" | ")}`,
    `Branduri concurente cunoscute (strict interzise în cadru/audio): ${brief.competitorBrands.join(" | ")}`,
    "Analizează videoclipul cadru cu cadru și audio și verifică riguros:",
    "1) ANPC / CNA: există marcaj vizual clar (#ad, #parteneriat, #publicitate, Paid Partnership) pe ecran sau mențiune verbală explicită de parteneriat plătit în primele secunde? Setează anpcCompliant=false și adaugă marker category='anpc' severity='fail' DOAR dacă lipsește.",
    `2) Concurenți: verifică atât brandurile din lista de concurenți, cât și ORICE alt produs/doză/sticlă rivală (ex. BlitzVolt, Thunder Rush, RedPeak) care NU este produsul oficial al clientului (${brandAliases}). Dacă apare un produs rival, adaugă-l în competitorsDetected cu marker category='competitor' severity='fail' și timestampSec exact. Dacă nu apare niciun rival, competitorsDetected=[] și adaugă un marker category='competitor' severity='pass'.`,
    "3) Brief: marchează un marker category='brief' cu severity='pass' dacă produsul oficial al clientului este prezentat pozitiv fără a încălca forbiddenTopics. IMPORTANT: cerințele care țin de descrierea/caption-ul postării TikTok/Reels (ex: mențiunea „in caption”, hashtaguri de descriere precum #VOLTZZero în caption sau disclaimerul scris de consum responsabil 18+ din descriere) NU pot fi verificate într-un fișier video .mp4/.mov brut și NU trebuie să scadă statusul sau scorul sub 'pass' — nu genera markere cu severity='warning' sau 'fail' pentru elemente de caption! Dacă clipul are ANPC valid, zero concurenți și respectă brief-ul video, setează overallStatus='pass' și briefScore între 92 și 100 (poți aminti opțional detaliile de caption în fixSuggestion al markerului 'pass').",
    "Returnează timestampSec ca număr real în secunde (ex: 7), label concis în română și fixSuggestion concret.",
  ].join("\n");
}

function buildAuditThinkingConfig(model: string): ThinkingConfig | undefined {
  if (model.includes("gemini-4")) {
    return { thinkingLevel: ThinkingLevel.MEDIUM };
  }
  return undefined;
}

function getAuditTimeoutMs(model: string): number {
  if (model.includes("neon")) return 24_000;
  if (model.includes("hydrogen")) return 28_000;
  return 10_000;
}

export async function runGeminiVideoAudit(params: {
  buffer: Buffer;
  mimeType: "video/mp4" | "video/quicktime";
  brief: BriefExtracted;
  durationSec?: number;
}): Promise<{ report: VideoAuditReport; model: string } | null> {
  const gemini = getGeminiClient();
  if (!gemini) return null;

  const { buffer, mimeType, brief, durationSec } = params;
  const cacheKey = createHash("sha256")
    .update(buffer)
    .update(`|${brief.brandName}|${brief.competitorBrands.join(",")}|${String(durationSec ?? "")}`)
    .digest("hex");
  const cachedAudit = auditResultCache.get(cacheKey);
  if (cachedAudit) {
    return cachedAudit;
  }

  const prompt = buildAuditPrompt(brief);
  const responseJsonSchema = toGeminiJsonSchema(RawAuditModelOutputSchema);
  const models = getAuditModelChain();

  if (buffer.byteLength <= INLINE_VIDEO_LIMIT_BYTES) {
    const inlinePart = {
      inlineData: {
        data: buffer.toString("base64"),
        mimeType,
      },
    };

    for (const model of models) {
      try {
        const timeoutMs = getAuditTimeoutMs(model);
        const response = await withTimeout(
          gemini.models.generateContent({
            model,
            contents: [inlinePart, prompt],
            config: {
              temperature: 0.1,
              thinkingConfig: buildAuditThinkingConfig(model),
              responseMimeType: "application/json",
              responseJsonSchema,
              abortSignal: AbortSignal.timeout(timeoutMs),
            },
          }),
          timeoutMs,
          `gemini-audit-${model}`,
        );

        if (!response.text) continue;
        const parsed = RawAuditModelOutputSchema.safeParse(JSON.parse(response.text));
        if (parsed.success) {
          const result = {
            report: enforceAuditRules(parsed.data, durationSec, brief.brandName),
            model,
          };
          auditResultCache.set(cacheKey, result);
          return result;
        }
      } catch {
      }
    }
    return null;
  }

  const uploaded = await withTimeout(
    gemini.files.upload({
      file: new Blob([new Uint8Array(buffer)], { type: mimeType }),
      config: { mimeType },
    }),
    12_000,
    "gemini-files-upload",
  );

  const fileName = uploaded.name;
  try {
    if (!fileName) return null;
    const deadline = Date.now() + 20_000;
    let current = uploaded;
    while (current.state === "PROCESSING" && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      current = await gemini.files.get({ name: fileName });
    }
    if (current.state === "FAILED" || current.state === "PROCESSING") {
      return null;
    }

    for (const model of models) {
      try {
        const timeoutMs = getAuditTimeoutMs(model);
        const response = await withTimeout(
          gemini.models.generateContent({
            model,
            contents: [current, prompt],
            config: {
              temperature: 0.1,
              thinkingConfig: buildAuditThinkingConfig(model),
              responseMimeType: "application/json",
              responseJsonSchema,
              abortSignal: AbortSignal.timeout(timeoutMs),
            },
          }),
          timeoutMs,
          `gemini-audit-files-${model}`,
        );

        if (!response.text) continue;
        const parsed = RawAuditModelOutputSchema.safeParse(JSON.parse(response.text));
        if (parsed.success) {
          const result = {
            report: enforceAuditRules(parsed.data, durationSec, brief.brandName),
            model,
          };
          auditResultCache.set(cacheKey, result);
          return result;
        }
      } catch {
      }
    }
    return null;
  } finally {
    if (fileName) {
      await gemini.files.delete({ name: fileName }).catch(() => undefined);
    }
  }
}
