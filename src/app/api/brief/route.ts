import { GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import Exa from "exa-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isDemoSafe } from "@/lib/demo";
import { MOCK_BRIEF_BY_DEMO_KEY, MOCK_CAMPAIGN_IDS } from "@/lib/mock-data";
import {
  BriefExtractedSchema,
  BriefRequestSchema,
  type ApiError,
  type BrandRiskReport,
  type BriefExtracted,
  type BriefRequest,
  type BriefResponse,
} from "@/types/schema";

type DemoKey = NonNullable<BriefRequest["demoKey"]>;

/** Same limit as the `briefs` bucket. */
const MAX_BRIEF_BYTES = 20 * 1024 * 1024;

/** Seeded campaigns behind each demo preset, so the agency UI can open the campaign right away. */
const DEMO_CAMPAIGN_IDS: Record<DemoKey, string> = {
  energy_drink: MOCK_CAMPAIGN_IDS.voltz,
  lumina_skin: MOCK_CAMPAIGN_IDS.lumina,
};

type BriefSource = { file?: File; url?: string };

function badRequest(error: string, details?: unknown) {
  return NextResponse.json<ApiError>({ error, ...(details ? { details } : {}) }, { status: 400 });
}

/**
 * POST /api/brief
 * - multipart { file: PDF, agencyId, url?, demoKey? }
 * - JSON { agencyId, url?, demoKey? }
 * Demo Safe Mode, or a demoKey with nothing else, answers from the cached presets (meta.source "cache").
 */
export async function POST(request: NextRequest) {
  const started = Date.now();
  const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false;

  let req: BriefRequest;
  let file: File | undefined;

  if (isMultipart) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return badRequest("Could not read the upload");
    }
    const parsed = BriefRequestSchema.safeParse({
      agencyId: form.get("agencyId"),
      url: form.get("url") || undefined,
      demoKey: form.get("demoKey") || undefined,
    });
    if (!parsed.success) return badRequest("Invalid brief request", z.flattenError(parsed.error).fieldErrors);
    req = parsed.data;

    const upload = form.get("file");
    if (upload instanceof File && upload.size > 0) {
      if (upload.type !== "application/pdf") return badRequest("The brief must be a PDF");
      if (upload.size > MAX_BRIEF_BYTES) {
        return badRequest(`The PDF is larger than ${MAX_BRIEF_BYTES / 1024 / 1024} MB`);
      }
      file = upload;
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest("Body must be JSON or multipart/form-data");
    }
    const parsed = BriefRequestSchema.safeParse(body);
    if (!parsed.success) return badRequest("Invalid brief request", z.flattenError(parsed.error).fieldErrors);
    req = parsed.data;
  }

  if (!file && !req.url && !req.demoKey) {
    return badRequest("Send a PDF brief, a brand URL or a demoKey");
  }

  const demoSafe = isDemoSafe(request);
  if (demoSafe || (req.demoKey && !file && !req.url)) {
    const demoKey = req.demoKey ?? guessDemoKey(file?.name ?? req.url);
    const { brief, risk } = MOCK_BRIEF_BY_DEMO_KEY[demoKey];
    return NextResponse.json<BriefResponse>({
      brief,
      risk,
      campaignId: DEMO_CAMPAIGN_IDS[demoKey],
      meta: { source: "cache", ms: Date.now() - started },
    });
  }

  try {
    const brief = await extractBrief({ file, url: req.url });
    const risk = await assessRisk(brief);
    return NextResponse.json<BriefResponse>({ brief, risk, meta: { source: "live", ms: Date.now() - started } });
  } catch (err) {
    console.error("[api/brief] live analysis failed", { agencyId: req.agencyId, url: req.url, file: file?.name, err });
    const error = err instanceof BriefError ? err.message : "Couldn't analyse the brief. Try again or use a demo brief.";
    return NextResponse.json<ApiError>({ error }, { status: 502 });
  }
}

/** In Demo Safe Mode an uploaded Lumina brief should still show Lumina, not the energy drink. */
function guessDemoKey(hint: string | undefined): DemoKey {
  return hint && /lumina|skin/i.test(hint) ? "lumina_skin" : "energy_drink";
}

/** Thrown with a message that is safe and useful to show in the agency UI. */
class BriefError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "BriefError";
  }
}

let gemini: GoogleGenAI | undefined;
function geminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return (gemini ??= new GoogleGenAI({ apiKey }));
}

let exa: Exa | undefined;
function exaClient(): Exa {
  const apiKey = process.env.EXA_API_KEY;
  if (!apiKey) throw new Error("EXA_API_KEY is not set");
  return (exa ??= new Exa(apiKey));
}

const BRIEF_JSON_SCHEMA = z.toJSONSchema(BriefExtractedSchema);
// Gemini takes plain JSON Schema; the `$schema` dialect marker is not part of it.
delete BRIEF_JSON_SCHEMA.$schema;

const EXTRACT_PROMPT = `You read a brand's campaign brief for a Romanian influencer agency and fill in the JSON schema.
- brandName: the brand as written in the brief.
- industry: a short category, e.g. "energy drinks", "skincare".
- budgetEur: the total campaign budget in euros as a number (15.000 € -> 15000). Convert RON at 5 RON = 1 EUR. 0 if the brief gives none.
- objective, targetAudience: one or two sentences each, in the brief's language.
- mandatoryMessages: claims, hashtags or mentions every video must include.
- forbiddenTopics: things the videos must not show or say.
- competitorBrands: competitor brands named in the brief, or that must not appear.
- deadline: ISO date (YYYY-MM-DD) if the brief gives one, otherwise leave it out.
- brandUrl: the brand's website if the brief gives one, otherwise leave it out.
Use only what the brief says. Empty arrays when it says nothing. Do not invent.`;

const GEMINI_MODEL = "gemini-4-neon";
const GEMINI_TIMEOUT_MS = 20_000;
const EXA_TIMEOUT_MS = 8_000;
const PAGE_TEXT_MAX_CHARS = 12_000;

/** Gemini 4 Neon reads the PDF natively, or the page text fetched with Exa for a URL. */
async function extractBrief(source: BriefSource): Promise<BriefExtracted> {
  let briefPart: Part;
  if (source.file) {
    const data = Buffer.from(await source.file.arrayBuffer()).toString("base64");
    briefPart = { inlineData: { data, mimeType: "application/pdf" } };
  } else if (source.url) {
    briefPart = { text: `Brand page ${source.url}:\n\n${await fetchPageText(source.url)}` };
  } else {
    throw new BriefError("Send a PDF brief or a brand URL");
  }

  let text: string | undefined;
  try {
    const response = await geminiClient().models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts: [briefPart, { text: EXTRACT_PROMPT }] }],
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: "application/json",
        responseJsonSchema: BRIEF_JSON_SCHEMA,
        abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    });
    text = response.text;
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new BriefError(
      timedOut
        ? "The AI didn't answer in time. Try again or use a demo brief."
        : "The AI service failed. Try again or use a demo brief.",
      { cause: err },
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(text ?? "");
  } catch (err) {
    throw new BriefError("The AI answer wasn't valid JSON. Try again or use a demo brief.", { cause: err });
  }
  const parsed = BriefExtractedSchema.safeParse(json);
  if (!parsed.success) {
    throw new BriefError("The AI couldn't read all the fields of this brief. Try again or use a demo brief.", {
      cause: z.flattenError(parsed.error),
    });
  }
  return { ...parsed.data, brandUrl: parsed.data.brandUrl ?? source.url };
}

async function fetchPageText(url: string): Promise<string> {
  let pageText: string | undefined;
  try {
    const { results } = await exaClient().getContents(
      [url],
      { text: { maxCharacters: PAGE_TEXT_MAX_CHARS } },
      { timeout: EXA_TIMEOUT_MS },
    );
    pageText = results[0]?.text;
  } catch (err) {
    throw new BriefError("Couldn't open that page. Check the link or upload the PDF brief.", { cause: err });
  }
  if (!pageText?.trim()) {
    throw new BriefError("That page has no readable text. Upload the PDF brief instead.");
  }
  return pageText;
}

/**
 * TODO(6c): two Exa searches (official site + recent news, RO/EN) in parallel, then a Gemini synthesis.
 * Until then this is the fallback the route will also use when Exa is down: it says the check didn't run.
 */
async function assessRisk(brief: BriefExtracted): Promise<BrandRiskReport> {
  return {
    score: 50,
    riskLevel: "medium",
    summary: `The reputation check for ${brief.brandName} didn't run, so this score is neutral, not a verdict.`,
    redFlags: [],
    positiveSignals: [],
    sources: [],
  };
}
