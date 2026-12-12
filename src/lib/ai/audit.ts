import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { getAuditModelChain, getGeminiClient } from "@/lib/ai/client";
import {
  RawAuditModelOutputSchema,
  withTimeout,
  type RawAuditModelOutput,
} from "@/lib/ai/schemas";
import {
  MAX_VIDEO_BYTES,
  VideoAuditReportSchema,
  type AuditSeverity,
  type BriefExtracted,
  type VideoAuditMarker,
  type VideoAuditReport,
} from "@/types/schema";

const INLINE_VIDEO_LIMIT_BYTES = 18 * 1024 * 1024;

export class PayloadTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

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

export function enforceAuditRules(
  raw: RawAuditModelOutput,
  durationSec?: number,
): VideoAuditReport {
  const seenCompetitors = new Set<string>();
  const competitorsDetected: string[] = [];
  for (const brand of raw.competitorsDetected) {
    const clean = brand.trim();
    const key = clean.toLowerCase();
    if (clean && !seenCompetitors.has(key)) {
      seenCompetitors.add(key);
      competitorsDetected.push(clean);
    }
  }

  const markers: VideoAuditMarker[] = raw.markers.map((marker) => ({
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

export async function loadVideoBuffer(
  videoUrl: string,
): Promise<{ buffer: Buffer; mimeType: "video/mp4" | "video/quicktime" } | null> {
  if (videoUrl.startsWith("/")) {
    const publicRoot = path.resolve(process.cwd(), "public");
    const relativePath = videoUrl.replace(/^\/+/, "");
    const resolved = path.resolve(publicRoot, relativePath);
    if (!resolved.startsWith(`${publicRoot}${path.sep}`)) {
      return null;
    }
    try {
      const buffer = await readFile(resolved);
      if (buffer.byteLength > MAX_VIDEO_BYTES) {
        throw new PayloadTooLargeError("Video exceeds 30 MB limit");
      }
      return {
        buffer,
        mimeType: detectVideoMimeType(undefined, videoUrl),
      };
    } catch (err) {
      if (err instanceof PayloadTooLargeError) throw err;
      return null;
    }
  }

  if (!/^https?:\/\//i.test(videoUrl)) {
    return null;
  }

  const response = await fetch(videoUrl, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    return null;
  }

  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) {
    throw new PayloadTooLargeError("Video exceeds 30 MB limit");
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.byteLength === 0) {
    return null;
  }
  if (buffer.byteLength > MAX_VIDEO_BYTES) {
    throw new PayloadTooLargeError("Video exceeds 30 MB limit");
  }

  return {
    buffer,
    mimeType: detectVideoMimeType(response.headers.get("content-type"), videoUrl),
  };
}

function buildAuditPrompt(brief: BriefExtracted): string {
  return [
    "Ești un auditor legal ANPC & brand safety pentru campanii video TikTok/Reels în România.",
    `Brand client: ${brief.brandName} (${brief.industry}).`,
    `Obiectiv campanie: ${brief.objective}`,
    `Mesaje obligatorii din brief: ${brief.mandatoryMessages.join(" | ")}`,
    `Subiecte strict interzise: ${brief.forbiddenTopics.join(" | ")}`,
    `Branduri concurente interzise în cadru/audio: ${brief.competitorBrands.join(" | ")}`,
    "Analizează videoclipul cadru cu cadru și audio și verifică:",
    "1) ANPC / CNA: există marcaj vizual clar (#ad, #parteneriat, #publicitate, Paid Partnership) sau mențiune comercială clară în primele secunde? Setează anpcCompliant=false dacă lipsește.",
    "2) Concurenți: apare vizual (sticlă, doză, logo, produs) sau verbal vreun brand din competitorBrands? Listează-le exact în competitorsDetected cu timestampSec precis.",
    "3) Brief: respectă mandatoryMessages și evită forbiddenTopics? Oferă markere precise în secunde (număr real, ex: 7.5) cu label scurt în română și fixSuggestion concret.",
  ].join("\n");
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
  const prompt = buildAuditPrompt(brief);
  const responseJsonSchema = z.toJSONSchema(RawAuditModelOutputSchema);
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
        const timeoutMs = model.includes("pro") ? 11_000 : 10_000;
        const response = await withTimeout(
          gemini.models.generateContent({
            model,
            contents: [inlinePart, prompt],
            config: {
              temperature: 0.1,
              thinkingConfig: model.includes("pro")
                ? { thinkingBudget: 1024 }
                : undefined,
              responseMimeType: "application/json",
              responseJsonSchema,
            },
          }),
          timeoutMs,
          `gemini-audit-${model}`,
        );

        if (!response.text) continue;
        const parsed = RawAuditModelOutputSchema.safeParse(JSON.parse(response.text));
        if (parsed.success) {
          return {
            report: enforceAuditRules(parsed.data, durationSec),
            model,
          };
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
        const timeoutMs = model.includes("pro") ? 11_000 : 10_000;
        const response = await withTimeout(
          gemini.models.generateContent({
            model,
            contents: [current, prompt],
            config: {
              temperature: 0.1,
              thinkingConfig: model.includes("pro")
                ? { thinkingBudget: 1024 }
                : undefined,
              responseMimeType: "application/json",
              responseJsonSchema,
            },
          }),
          timeoutMs,
          `gemini-audit-files-${model}`,
        );

        if (!response.text) continue;
        const parsed = RawAuditModelOutputSchema.safeParse(JSON.parse(response.text));
        if (parsed.success) {
          return {
            report: enforceAuditRules(parsed.data, durationSec),
            model,
          };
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
