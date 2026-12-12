import { GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import Exa from "exa-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isDemoSafe } from "@/lib/demo";
import { MOCK_BRIEF_BY_DEMO_KEY, MOCK_CAMPAIGN_IDS } from "@/lib/mock-data";
import {
  BrandRiskReportSchema,
  BriefExtractedSchema,
  BriefRequestSchema,
  type ApiError,
  type BrandRiskReport,
  type BriefExtracted,
  type BriefRequest,
  type BriefResponse,
  type RiskSource,
} from "@/types/schema";
import { createCampaign, UnknownAgencyError } from "../campaigns/create-campaign";

type DemoKey = NonNullable<BriefRequest["demoKey"]>;

// Vercel refuses request bodies over 4.5 MB before this route runs, so the agency UI has to check the size
// first; this limit gives the files that do arrive a clear message.
const MAX_BRIEF_BYTES = 4 * 1024 * 1024;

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
 * Demo Safe Mode, or a demoKey with nothing else, answers from the cached presets and their seeded campaigns
 * (meta.source "cache"). Otherwise Gemini and Exa read the brief live and it is saved as a new draft campaign;
 * live briefs are limited per IP (429).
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
  // The schema accepts any URL, javascript: and file: included; this one is fetched and saved as the brand's site.
  if (req.url && !["http:", "https:"].includes(URL.parse(req.url)?.protocol ?? "")) {
    return badRequest("The link must start with http:// or https://");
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

  const waitSec = liveBriefWaitSec(clientIp(request));
  if (waitSec > 0) {
    return NextResponse.json<ApiError>(
      { error: `Too many live briefs from this network. Try again in ${Math.ceil(waitSec / 60)} min, or use a demo brief.` },
      { status: 429, headers: { "Retry-After": String(waitSec) } },
    );
  }

  let brief: BriefExtracted;
  let risk: BrandRiskReport;
  try {
    if (req.url) {
      // With a URL the reputation search can start from the domain while Gemini reads the brief.
      // assessRisk settles its own failures and never rejects, so a failed extraction answers at once.
      [brief, risk] = await Promise.all([
        extractBrief({ file, url: req.url }),
        assessRisk({ brandName: brandHintFromUrl(req.url), brandUrl: req.url }),
      ]);
    } else {
      // A PDF alone: the search needs the brand name, which only the extraction gives.
      brief = await extractBrief({ file });
      risk = await assessRisk(brief);
    }
  } catch (err) {
    console.error("[api/brief] live analysis failed", { agencyId: req.agencyId, url: req.url, file: file?.name, err });
    const error = err instanceof BriefError ? err.message : "Couldn't analyse the brief. Try again or use a demo brief.";
    return NextResponse.json<ApiError>({ error }, { status: 502 });
  }

  // The agency UI opens the campaign next, so a brief that can't be saved is an error, not a 200 without campaignId.
  try {
    const campaign = await createCampaign({
      agencyId: req.agencyId,
      brandName: brief.brandName,
      brandUrl: brief.brandUrl,
      budgetEur: brief.budgetEur,
      brief,
      risk,
    });
    return NextResponse.json<BriefResponse>({
      brief,
      risk,
      campaignId: campaign.id,
      meta: { source: "live", ms: Date.now() - started },
    });
  } catch (err) {
    if (err instanceof UnknownAgencyError) return badRequest("Unknown agency");
    console.error("[api/brief] failed to save the campaign", { agencyId: req.agencyId, brand: brief.brandName, err });
    return NextResponse.json<ApiError>(
      { error: "The brief was read but the campaign couldn't be saved. Try again." },
      { status: 502 },
    );
  }
}

// The route is public and every live brief pays for Gemini and Exa calls, so each IP gets a few per window.
// The count lives in this instance's memory: Fluid Compute reuses instances, which stops a client stuck in a
// loop, not a spread-out attack (that needs a Vercel Firewall rule). A venue's Wi-Fi puts a whole room behind
// one IP, so the limit is generous.
const LIVE_BRIEFS_PER_WINDOW = 10;
const LIVE_BRIEF_WINDOW_MS = 10 * 60 * 1000;
const liveBriefsByIp = new Map<string, number[]>();

/** Vercel overwrites both headers with the caller's real IP, so a client can't choose its own. */
function clientIp(request: NextRequest): string {
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

/** 0 when this IP may run a live brief now (the run is counted), otherwise the seconds until it may. */
function liveBriefWaitSec(ip: string): number {
  const now = Date.now();
  const recent = (liveBriefsByIp.get(ip) ?? []).filter((t) => now - t < LIVE_BRIEF_WINDOW_MS);
  if (recent.length >= LIVE_BRIEFS_PER_WINDOW) {
    liveBriefsByIp.set(ip, recent);
    return Math.ceil((recent[0] + LIVE_BRIEF_WINDOW_MS - now) / 1000);
  }
  liveBriefsByIp.set(ip, [...recent, now]);
  return 0;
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

const GEMINI_MODEL = "gemini-4-neon";
const EXTRACT_TIMEOUT_MS = 20_000;
// Measured on gemini-4-neon (medium thinking) for this summary: 16-29 s, sometimes over 30 s, once 67 s.
// The level itself barely changes it (LOW was not faster), so the budget is wider here and only the rare
// tail falls back to neutral.
const RISK_TIMEOUT_MS = 45_000;
const EXA_TIMEOUT_MS = 8_000;
const PAGE_TEXT_MAX_CHARS = 12_000;
// The official site mostly praises itself; two pages say what the brand does, the news carries the signal.
const RISK_OFFICIAL_RESULTS = 2;
const RISK_NEWS_RESULTS = 5;
const RISK_TEXT_MAX_CHARS = 1_200;

/** Gemini takes plain JSON Schema; the `$schema` dialect marker Zod adds is not part of it. */
function geminiSchema(schema: z.ZodType) {
  const jsonSchema = z.toJSONSchema(schema);
  delete jsonSchema.$schema;
  return jsonSchema;
}
const BRIEF_JSON_SCHEMA = geminiSchema(BriefExtractedSchema);
const RISK_JSON_SCHEMA = geminiSchema(BrandRiskReportSchema);

class GeminiError extends Error {
  constructor(
    readonly kind: "timeout" | "failed" | "invalid",
    options?: { cause?: unknown },
  ) {
    super(`Gemini ${kind}`, options);
    this.name = "GeminiError";
  }
}

/** One structured Gemini 4 Neon call: JSON constrained by `jsonSchema`, then checked with the Zod schema. */
async function generateJson<T>(
  parts: Part[],
  schema: z.ZodType<T>,
  jsonSchema: object,
  timeoutMs: number,
): Promise<T> {
  let text: string | undefined;
  try {
    const response = await geminiClient().models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
        abortSignal: AbortSignal.timeout(timeoutMs),
      },
    });
    text = response.text;
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new GeminiError(timedOut ? "timeout" : "failed", { cause: err });
  }

  let json: unknown;
  try {
    json = JSON.parse(text ?? "");
  } catch (err) {
    throw new GeminiError("invalid", { cause: err });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new GeminiError("invalid", { cause: z.flattenError(parsed.error) });
  return parsed.data;
}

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

const EXTRACT_ERRORS: Record<GeminiError["kind"], string> = {
  timeout: "The AI didn't answer in time. Try again or use a demo brief.",
  failed: "The AI service failed. Try again or use a demo brief.",
  invalid: "The AI couldn't read all the fields of this brief. Try again or use a demo brief.",
};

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

  try {
    const brief = await generateJson(
      [briefPart, { text: EXTRACT_PROMPT }],
      BriefExtractedSchema,
      BRIEF_JSON_SCHEMA,
      EXTRACT_TIMEOUT_MS,
    );
    return { ...brief, brandUrl: brief.brandUrl ?? source.url };
  } catch (err) {
    if (err instanceof GeminiError) throw new BriefError(EXTRACT_ERRORS[err.kind], { cause: err });
    throw err;
  }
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

/** Briefs often write the site without a scheme ("voltz.ro"), so that form is accepted too. */
function hostOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const parsed = URL.parse(url) ?? URL.parse(`https://${url}`);
  return parsed?.hostname.replace(/^www\./, "") || undefined;
}

/** "https://www.hellenergy.com/ro/" -> "hellenergy": a brand name to search with before the page is read. */
function brandHintFromUrl(url: string): string {
  return hostOf(url)?.split(".")[0] ?? url;
}

/** Fixed thresholds, so the badge colour always agrees with the number whatever the model wrote. */
function riskLevelFor(score: number): BrandRiskReport["riskLevel"] {
  if (score <= 33) return "low";
  if (score <= 66) return "medium";
  return "high";
}

function neutralRisk(summary: string, sources: RiskSource[] = []): BrandRiskReport {
  return { score: 50, riskLevel: "medium", summary, redFlags: [], positiveSignals: [], sources };
}

function riskCheckSkipped(brandName: string): BrandRiskReport {
  return neutralRisk(`The reputation check for ${brandName} didn't run, so this score is neutral, not a verdict.`);
}

type FoundArticle = { title: string; url: string; publishedAt?: string; text: string };

/** What the check knows about the brand: the whole brief after a PDF, only the URL while a page is still being read. */
type RiskSubject = { brandName: string; brandUrl?: string; industry?: string };

const RISK_PROMPT = (brandName: string, about: string) => `You check the public reputation of the brand "${brandName}"${about} for a Romanian influencer agency that is about to put its creators' faces next to it.
Use only the articles below. Score 0 = safe to work with, 100 = very risky (scandals, recalls, fines, lawsuits, boycotts, misleading ads, targeting minors).
Be brief, the agency reads this on one card:
- summary: at most 2 sentences in English: the verdict and what drives it.
- redFlags / positiveSignals: at most 3 each, one short sentence each, in English. Empty arrays when there are none.
- sources: at most 5, the articles that back your findings, with their exact title and url from the list, publishedAt when given, and their sentiment toward the brand.
Other companies, shops or products can share this name. Count an article only when it is about this brand (same website, industry or products). A namesake's trouble does not raise the score and is not a red flag; mention it in the summary only when people could confuse the two.
An official site praising itself is not evidence of safety. Little or no news coverage means uncertainty, not risk. Do not invent facts or URLs.`;

/**
 * Brand reputation from two Exa searches run in parallel (the official site, then recent news and
 * controversies in Romanian and English), summarised by Gemini. Never throws: when the search or
 * the summary fails, the report says the check didn't complete and keeps a neutral score.
 */
async function assessRisk({ brandName, brandUrl, industry }: RiskSubject): Promise<BrandRiskReport> {
  const host = hostOf(brandUrl);
  // The industry and the site tell the search and the model which "Lumina Skin" this is.
  const about = [industry, host && `website ${host}`].filter(Boolean).join(", ");
  const subject = industry ? `${brandName} ${industry}` : brandName;
  const contents = { text: { maxCharacters: RISK_TEXT_MAX_CHARS } };
  const twoYearsAgo = new Date(Date.now() - 2 * 365 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  let client: Exa;
  try {
    client = exaClient();
  } catch (err) {
    console.error("[api/brief] Exa unavailable, brand risk skipped", { brandName, err });
    return riskCheckSkipped(brandName);
  }

  const searches = await Promise.allSettled([
    client.search(
      host ? `${brandName} official website` : `${subject} official brand website Romania`,
      { numResults: RISK_OFFICIAL_RESULTS, contents, ...(host ? { includeDomains: [host] } : {}) },
      { timeout: EXA_TIMEOUT_MS },
    ),
    client.search(
      `${subject} news, controversy, scandal, recall, fine, boycott / ${subject} știri, controversă, scandal, amendă, retragere de pe piață`,
      { numResults: RISK_NEWS_RESULTS, contents, category: "news", startPublishedDate: twoYearsAgo },
      { timeout: EXA_TIMEOUT_MS },
    ),
  ]);

  const failed = searches.filter((s) => s.status === "rejected");
  if (failed.length) {
    console.error("[api/brief] Exa search failed", { brandName, reasons: failed.map((s) => s.reason) });
  }
  if (failed.length === searches.length) return riskCheckSkipped(brandName);

  const byUrl = new Map<string, FoundArticle>();
  for (const search of searches) {
    if (search.status !== "fulfilled") continue;
    for (const r of search.value.results) {
      if (!r.text?.trim() || byUrl.has(r.url)) continue;
      byUrl.set(r.url, { title: r.title ?? r.url, url: r.url, publishedAt: r.publishedDate?.slice(0, 10), text: r.text });
    }
  }
  const articles = [...byUrl.values()];
  if (!articles.length) {
    return neutralRisk(`No public coverage of ${brandName} was found, so this score is neutral, not a verdict.`);
  }

  const articleList = articles
    .map((a, i) => `[${i + 1}] ${a.title}\nurl: ${a.url}${a.publishedAt ? `\npublished: ${a.publishedAt}` : ""}\n${a.text}`)
    .join("\n\n");

  let report: BrandRiskReport;
  try {
    report = await generateJson(
      [{ text: `${RISK_PROMPT(brandName, about && ` (${about})`)}\n\nArticles:\n\n${articleList}` }],
      BrandRiskReportSchema,
      RISK_JSON_SCHEMA,
      RISK_TIMEOUT_MS,
    );
  } catch (err) {
    console.error("[api/brief] risk summary failed", { brandName, err });
    return neutralRisk(
      `Found ${articles.length} articles about ${brandName}, but the AI summary failed, so this score is neutral, not a verdict.`,
      articles.map(({ title, url, publishedAt }) => ({ title, url, publishedAt })),
    );
  }

  // Keep only sources Exa actually returned, so a link in the UI never points to an invented URL.
  const sources = report.sources.filter((s) => byUrl.has(s.url));
  return { ...report, riskLevel: riskLevelFor(report.score), sources };
}
