import { ApiError as GeminiApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import Exa from "exa-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canManageAgency, checkAccess } from "@/lib/auth";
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
 * (meta.source "cache"). Otherwise Gemini and Exa read the brief live and it is saved as a new draft campaign.
 * A live brief that can't run (AI down, per-IP limit, save failed) also answers from the cache, so the stage
 * never sees a 502; only a bad request is an error.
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
      return badRequest("Nu am putut citi fișierul încărcat");
    }
    const parsed = BriefRequestSchema.safeParse({
      agencyId: form.get("agencyId"),
      url: form.get("url") || undefined,
      demoKey: form.get("demoKey") || undefined,
    });
    if (!parsed.success) return badRequest("Cererea pentru brief e invalidă", z.flattenError(parsed.error).fieldErrors);
    req = parsed.data;

    const upload = form.get("file");
    if (upload instanceof File && upload.size > 0) {
      if (upload.type !== "application/pdf") return badRequest("Brief-ul trebuie să fie un PDF");
      if (upload.size > MAX_BRIEF_BYTES) {
        return badRequest(`PDF-ul depășește ${MAX_BRIEF_BYTES / 1024 / 1024} MB`);
      }
      file = upload;
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest("Corpul cererii trebuie să fie JSON sau multipart/form-data");
    }
    const parsed = BriefRequestSchema.safeParse(body);
    if (!parsed.success) return badRequest("Cererea pentru brief e invalidă", z.flattenError(parsed.error).fieldErrors);
    req = parsed.data;
  }

  if (!file && !req.url && !req.demoKey) {
    return badRequest("Trimite un PDF cu brief-ul, linkul brandului sau un demoKey");
  }
  // The schema accepts any URL, javascript: and file: included; this one is fetched and saved as the brand's site.
  if (req.url && !["http:", "https:"].includes(URL.parse(req.url)?.protocol ?? "")) {
    return badRequest("Linkul trebuie să înceapă cu http:// sau https://");
  }

  const access = await checkAccess((u) => canManageAgency(u, req.agencyId));
  if (access.denied) return access.denied;

  const demoKey = req.demoKey ?? guessDemoKey(file?.name ?? req.url);
  if (req.demoKey && !file && !req.url) return cachedBrief(demoKey, started, "preset");
  if (isDemoSafe(request)) return cachedBrief(demoKey, started, "demo-safe");

  const limited = liveBriefLimit(access.user.id);
  if (limited) {
    console.warn("[api/brief] live brief limit reached, answering from the cache", { limited, agencyId: req.agencyId });
    return cachedBrief(demoKey, started, "limit");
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
    console.error("[api/brief] live analysis failed, answering from the cache", {
      agencyId: req.agencyId,
      url: req.url,
      file: file?.name,
      err,
    });
    return cachedBrief(demoKey, started, "live-failed");
  }

  // The agency UI opens the campaign next, so a brief that can't be saved answers with the cached one and its campaign.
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
    if (err instanceof UnknownAgencyError) return badRequest("Agenția nu există");
    console.error("[api/brief] failed to save the campaign, answering from the cache", {
      agencyId: req.agencyId,
      brand: brief.brandName,
      err,
    });
    return cachedBrief(demoKey, started, "save-failed");
  }
}

type FallbackReason = "preset" | "demo-safe" | "limit" | "live-failed" | "save-failed";

/**
 * A cached preset with its seeded campaign. The live brief isn't mixed in: the campaign page must match it.
 * `x-brief-fallback` says why, so the UI and the browser's network tab can tell Demo Safe from a failure.
 */
function cachedBrief(demoKey: DemoKey, started: number, reason: FallbackReason) {
  const { brief, risk } = MOCK_BRIEF_BY_DEMO_KEY[demoKey];
  return NextResponse.json<BriefResponse>(
    {
      brief,
      risk,
      campaignId: DEMO_CAMPAIGN_IDS[demoKey],
      meta: { source: "cache", ms: Date.now() - started },
    },
    { headers: { "x-brief-fallback": reason } },
  );
}

// Every live brief pays for Gemini and Exa calls, so past these limits the route answers from the cache:
//   - per account: one start every 10 s (a double click runs once) and 10 per 10 minutes;
//   - for the whole app: 30 per 10 minutes and 60 per hour, so the bill has a ceiling whoever signs in.
// The counts live in this instance's memory: Fluid Compute reuses instances, which stops a client stuck in a
// loop, not a determined user (that needs a shared store).
const MINUTE_MS = 60 * 1000;
const BRIEF_COOLDOWN_MS = 10 * 1000;
const BRIEF_LIMITS = { account10m: 10, all10m: 30, allHour: 60 };
const liveBriefsByUser = new Map<string, number[]>();
let allLiveBriefs: number[] = [];

/** Which limit stops this account's live brief now, or null when it may run (the run is then counted). */
function liveBriefLimit(userId: string): "cooldown" | "account" | "global" | null {
  const now = Date.now();
  const mine = (liveBriefsByUser.get(userId) ?? []).filter((t) => now - t < 10 * MINUTE_MS);
  allLiveBriefs = allLiveBriefs.filter((t) => now - t < 60 * MINUTE_MS);
  const last = mine.at(-1);

  if (last !== undefined && now - last < BRIEF_COOLDOWN_MS) return "cooldown";
  if (mine.length >= BRIEF_LIMITS.account10m) return "account";
  const all10m = allLiveBriefs.filter((t) => now - t < 10 * MINUTE_MS).length;
  if (all10m >= BRIEF_LIMITS.all10m || allLiveBriefs.length >= BRIEF_LIMITS.allHour) return "global";

  liveBriefsByUser.set(userId, [...mine, now]);
  allLiveBriefs.push(now);
  return null;
}

/** In Demo Safe Mode an uploaded Lumina brief should still show Lumina, not the energy drink. */
function guessDemoKey(hint: string | undefined): DemoKey {
  return hint && /lumina|skin/i.test(hint) ? "lumina_skin" : "energy_drink";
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

// Every Gemini call in the app runs on hydrogen with medium thinking (team decision, Dec 12).
const GEMINI_MODEL = "gemini-4-hydrogen";
// Reading a 2-page brief takes 5-8 s. A one-off Gemini failure (overload, rate limit, timeout) gets one retry
// instead of the demo brief.
const EXTRACT_TIMEOUT_MS = 20_000;
// On neon (medium) this summary took 16-29 s and once 67 s; on hydrogen (low) a whole brief takes 12-19 s.
// The wide budget is kept for the rare slow answer, which would otherwise fall back to neutral.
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

/** One structured Gemini call: JSON constrained by `jsonSchema`, then checked with the Zod schema. */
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
Write every text field in Romanian, also when the brief is in another language: translate it. Keep brand and product names, hashtags and slogans the brief quotes word for word exactly as written, because creators must say them that way.
- brandName: the brand as written in the brief.
- industry: a short category, e.g. "băuturi energizante", "cosmetice — îngrijirea pielii".
- budgetEur: the total campaign budget in euros as a number (15.000 € -> 15000). Convert RON at 5 RON = 1 EUR. 0 if the brief gives none.
- objective, targetAudience: one or two sentences each.
- mandatoryMessages: claims, hashtags or mentions every video must include.
- forbiddenTopics: things the videos must not show or say.
- competitorBrands: competitor brands named in the brief, or that must not appear.
- deadline: ISO date (YYYY-MM-DD) if the brief gives one, otherwise leave it out.
- brandUrl: the brand's website if the brief gives one, otherwise leave it out.
Use only what the brief says. Empty arrays when it says nothing. Do not invent.`;

/** Gemini reads the PDF natively, or the page text fetched with Exa for a URL. */
async function extractBrief(source: BriefSource): Promise<BriefExtracted> {
  let briefPart: Part;
  if (source.file) {
    const data = Buffer.from(await source.file.arrayBuffer()).toString("base64");
    briefPart = { inlineData: { data, mimeType: "application/pdf" } };
  } else if (source.url) {
    briefPart = { text: `Brand page ${source.url}:\n\n${await fetchPageText(source.url)}` };
  } else {
    throw new Error("extractBrief needs a PDF or a URL");
  }

  const extract = () =>
    generateJson([briefPart, { text: EXTRACT_PROMPT }], BriefExtractedSchema, BRIEF_JSON_SCHEMA, EXTRACT_TIMEOUT_MS);
  let brief: BriefExtracted;
  try {
    brief = await extract();
  } catch (err) {
    if (!isWorthRetrying(err)) throw err;
    console.warn("[api/brief] Gemini extraction failed once, retrying", { err });
    brief = await extract();
  }
  return { ...brief, brandUrl: brief.brandUrl ?? source.url };
}

/** A timeout, an unreadable answer, a rate limit or a server error can pass; a rejected request would fail again. */
function isWorthRetrying(err: unknown): boolean {
  if (!(err instanceof GeminiError)) return false;
  if (err.kind !== "failed") return true;
  const status = err.cause instanceof GeminiApiError ? err.cause.status : undefined;
  return status === undefined || status === 429 || status >= 500;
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
    throw new Error(`Exa couldn't fetch ${url}`, { cause: err });
  }
  if (!pageText?.trim()) throw new Error(`${url} has no readable text`);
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
  return neutralRisk(`Verificarea reputației pentru ${brandName} nu a rulat, așa că scorul e neutru, nu un verdict.`);
}

type FoundArticle = { title: string; url: string; publishedAt?: string; text: string };

/** What the check knows about the brand: the whole brief after a PDF, only the URL while a page is still being read. */
type RiskSubject = { brandName: string; brandUrl?: string; industry?: string };

const RISK_PROMPT = (brandName: string, about: string) => `You check the public reputation of the brand "${brandName}"${about} for a Romanian influencer agency that is about to put its creators' faces next to it.
Use only the articles below. Score 0 = safe to work with, 100 = very risky (scandals, recalls, fines, lawsuits, boycotts, misleading ads, targeting minors).
Be brief, the agency reads this on one card:
- summary: at most 2 sentences in Romanian: the verdict and what drives it.
- redFlags / positiveSignals: at most 3 each, one short sentence each, in Romanian. Empty arrays when there are none.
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
    return neutralRisk(`Nu am găsit articole publice despre ${brandName}, așa că scorul e neutru, nu un verdict.`);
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
      `Am găsit ${articles.length} articole despre ${brandName}, dar rezumatul AI a eșuat, așa că scorul e neutru, nu un verdict.`,
      articles.map(({ title, url, publishedAt }) => ({ title, url, publishedAt })),
    );
  }

  // Keep only sources Exa actually returned, so a link in the UI never points to an invented URL.
  const sources = report.sources.filter((s) => byUrl.has(s.url));
  return { ...report, riskLevel: riskLevelFor(report.score), sources };
}
