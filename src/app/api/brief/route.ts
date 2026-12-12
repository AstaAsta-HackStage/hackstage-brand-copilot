import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isDemoSafe } from "@/lib/demo";
import { MOCK_BRIEF_BY_DEMO_KEY, MOCK_CAMPAIGN_IDS } from "@/lib/mock-data";
import {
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
    return NextResponse.json<ApiError>(
      { error: "Live brief analysis isn't available yet. Use one of the demo briefs." },
      { status: 501 },
    );
  }
}

/** In Demo Safe Mode an uploaded Lumina brief should still show Lumina, not the energy drink. */
function guessDemoKey(hint: string | undefined): DemoKey {
  return hint && /lumina|skin/i.test(hint) ? "lumina_skin" : "energy_drink";
}

/** TODO(6b): Gemini 4 Neon reads the PDF natively, or the page text fetched with Exa for a URL. */
async function extractBrief(source: BriefSource): Promise<BriefExtracted> {
  throw new Error(`extractBrief not implemented (${source.file ? "pdf" : "url"})`);
}

/** TODO(6c): two Exa searches (official site + recent news, RO/EN) in parallel, then a Gemini synthesis. */
async function assessRisk(brief: BriefExtracted): Promise<BrandRiskReport> {
  throw new Error(`assessRisk not implemented (${brief.brandName})`);
}
