import { NextResponse } from "next/server";
import {
  InvalidVideoUrlError,
  PayloadTooLargeError,
  detectVideoMimeType,
  isAllowedVideoFile,
  loadVideoBuffer,
  runGeminiVideoAudit,
  validateAllowedVideoUrl,
} from "@/lib/ai/audit";
import {
  getGeminiClient,
  getSupabaseReadClient,
  getSupabaseWriteClient,
} from "@/lib/ai/client";
import { getFallbackAudit, getFallbackBrief } from "@/lib/ai/fallback";
import {
  AuditVideoRouteInputSchema,
  acquireLiveAiSlot,
  checkLiveAiLimit,
  isP3DemoSafe,
  isValidUuid,
  logP3,
} from "@/lib/ai/schemas";
import {
  getSessionUser,
  requireAgencyAccess,
  requireCreatorOrAgency,
} from "@/lib/auth";
import {
  BriefExtractedSchema,
  MAX_VIDEO_BYTES,
  type AuditVideoResponse,
  type BriefExtracted,
  type ResponseMeta,
  type VideoAuditReport,
} from "@/types/schema";

export const maxDuration = 60;

async function resolveBrief(params: {
  providedBrief?: BriefExtracted;
  campaignId?: string;
  deliverableId?: string;
  hint?: string;
}): Promise<BriefExtracted> {
  if (params.providedBrief) {
    return params.providedBrief;
  }

  const db = getSupabaseReadClient();
  if (db) {
    try {
      let targetCampaignId = isValidUuid(params.campaignId) ? params.campaignId : undefined;

      if (!targetCampaignId && isValidUuid(params.deliverableId)) {
        const { data: delivRow } = await db
          .from("deliverables")
          .select("campaign_id")
          .eq("id", params.deliverableId)
          .maybeSingle();
        if (delivRow && typeof delivRow.campaign_id === "string") {
          targetCampaignId = delivRow.campaign_id;
        }
      }

      if (targetCampaignId) {
        const { data: campRow } = await db
          .from("campaigns")
          .select("brief_json")
          .eq("id", targetCampaignId)
          .maybeSingle();
        const parsed = BriefExtractedSchema.safeParse(campRow?.brief_json);
        if (parsed.success) {
          return parsed.data;
        }
      }
    } catch {
    }
  }

  return getFallbackBrief(params.campaignId ?? params.hint);
}

async function persistAuditResult(
  deliverableId: string | undefined,
  campaignId: string | undefined,
  audit: VideoAuditReport,
): Promise<boolean> {
  if (!isValidUuid(deliverableId)) return false;
  const db = getSupabaseWriteClient();
  if (!db) return false;

  try {
    let query = db
      .from("deliverables")
      .update({
        audit_json: audit,
        status: "ai_checked",
      })
      .eq("id", deliverableId)
      .in("status", ["uploaded", "ai_checked", "revision_requested"]);

    if (isValidUuid(campaignId)) {
      query = query.eq("campaign_id", campaignId);
    }

    const { data, error } = await query.select("id").maybeSingle();
    return !error && Boolean(data);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Intră în cont ca să faci asta." },
      { status: 401 },
    );
  }

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();

  let deliverableId: string | undefined;
  let campaignId: string | undefined;
  let videoUrl = "";
  let durationSec: number | undefined;
  let providedBrief: BriefExtracted | undefined;
  let inlineFileBuffer: Buffer | null = null;
  let inlineFileMime: "video/mp4" | "video/quicktime" = "video/mp4";

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return NextResponse.json({ error: "Nu am putut citi fișierul încărcat." }, { status: 400 });
    }

    const fileEntry = form.get("file");
    const formVideoUrl = form.get("videoUrl");
    const formCampaignId = form.get("campaignId");
    const formDeliverableId = form.get("deliverableId");
    const formDuration = form.get("durationSec");
    const formBrief = form.get("brief");

    campaignId = typeof formCampaignId === "string" && formCampaignId.trim() ? formCampaignId.trim() : undefined;
    deliverableId = typeof formDeliverableId === "string" && formDeliverableId.trim() ? formDeliverableId.trim() : undefined;
    videoUrl = typeof formVideoUrl === "string" ? formVideoUrl.trim() : "";

    if (typeof formDuration === "string" && formDuration.trim()) {
      const parsedDur = Number(formDuration);
      if (Number.isFinite(parsedDur) && parsedDur > 0) {
        durationSec = parsedDur;
      }
    }

    if (typeof formBrief === "string" && formBrief.trim()) {
      try {
        const parsedBrief = BriefExtractedSchema.safeParse(JSON.parse(formBrief));
        if (!parsedBrief.success) {
          return NextResponse.json(
            { error: "Brief invalid pentru verificare.", details: parsedBrief.error.flatten() },
            { status: 400 },
          );
        }
        providedBrief = parsedBrief.data;
      } catch {
        return NextResponse.json({ error: "Format JSON invalid pentru brief." }, { status: 400 });
      }
    }

    if (videoUrl && !validateAllowedVideoUrl(videoUrl)) {
      return NextResponse.json(
        { error: "URL-ul video trebuie să fie din bucket-ul deliverables-video sau /demo-samples/." },
        { status: 400 },
      );
    }

    if (fileEntry && typeof fileEntry === "object" && "arrayBuffer" in fileEntry) {
      const file = fileEntry as File;
      if (file.size === 0) {
        return NextResponse.json({ error: "Fișierul video este gol." }, { status: 400 });
      }
      if (file.size > MAX_VIDEO_BYTES) {
        return NextResponse.json({ error: "Videoclipul depășește limita de 30 MB." }, { status: 413 });
      }
      if (!isAllowedVideoFile(file.type, file.name)) {
        return NextResponse.json({ error: "Sunt acceptate doar videoclipuri MP4 sau MOV." }, { status: 400 });
      }
      inlineFileBuffer = Buffer.from(await file.arrayBuffer());
      inlineFileMime = detectVideoMimeType(file.type, file.name);
      if (!videoUrl) {
        videoUrl = file.name || "uploaded.mp4";
      }
    } else if (!videoUrl) {
      return NextResponse.json(
        { error: "Trimite un fișier video sau un videoUrl valid." },
        { status: 400 },
      );
    }
  } else {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Corpul cererii nu este JSON valid." }, { status: 400 });
    }

    const parsed = AuditVideoRouteInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Date invalide pentru auditul video.", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    deliverableId = parsed.data.deliverableId;
    campaignId = parsed.data.campaignId;
    videoUrl = parsed.data.videoUrl;
    durationSec = parsed.data.durationSec;
    providedBrief = parsed.data.brief;

    if (!validateAllowedVideoUrl(videoUrl)) {
      return NextResponse.json(
        { error: "URL-ul video trebuie să fie din bucket-ul deliverables-video sau /demo-samples/." },
        { status: 400 },
      );
    }
  }

  if (isValidUuid(deliverableId)) {
    const db = getSupabaseReadClient();
    if (!db) {
      return NextResponse.json(
        { error: "Baza de date nu este configurată." },
        { status: 503 },
      );
    }
    const { data: delivRow, error: delivError } = await db
      .from("deliverables")
      .select("creator_id, campaign_id")
      .eq("id", deliverableId)
      .maybeSingle();
    if (delivError || !delivRow) {
      return NextResponse.json(
        { error: "Clipul nu există." },
        { status: 404 },
      );
    }
    if (isValidUuid(campaignId) && campaignId !== delivRow.campaign_id) {
      return NextResponse.json(
        { error: "Contul tău nu are acces aici." },
        { status: 403 },
      );
    }
    const { data: campRow, error: campError } = await db
      .from("campaigns")
      .select("agency_id")
      .eq("id", delivRow.campaign_id)
      .maybeSingle();
    if (campError || !campRow) {
      return NextResponse.json(
        { error: "Campania nu există." },
        { status: 404 },
      );
    }
    const denied = await requireCreatorOrAgency(
      delivRow.creator_id,
      campRow.agency_id,
    );
    if (denied) return denied;
  } else if (isValidUuid(campaignId)) {
    const db = getSupabaseReadClient();
    if (!db) {
      return NextResponse.json(
        { error: "Baza de date nu este configurată." },
        { status: 503 },
      );
    }
    const { data: campRow, error: campError } = await db
      .from("campaigns")
      .select("agency_id")
      .eq("id", campaignId)
      .maybeSingle();
    if (campError || !campRow) {
      return NextResponse.json(
        { error: "Campania nu există." },
        { status: 404 },
      );
    }
    if (sessionUser.role === "creator") {
      if (!sessionUser.creatorId) {
        return NextResponse.json(
          { error: "Contul tău nu are acces aici." },
          { status: 403 },
        );
      }
      const { data: ccRow, error: ccError } = await db
        .from("campaign_creators")
        .select("id")
        .eq("campaign_id", campaignId)
        .eq("creator_id", sessionUser.creatorId)
        .maybeSingle();
      if (ccError || !ccRow) {
        return NextResponse.json(
          { error: "Contul tău nu are acces aici." },
          { status: 403 },
        );
      }
      const denied = await requireCreatorOrAgency(
        sessionUser.creatorId,
        campRow.agency_id,
      );
      if (denied) return denied;
    } else {
      const denied = await requireAgencyAccess(campRow.agency_id);
      if (denied) return denied;
    }
  } else {
    if (inlineFileBuffer && sessionUser.role !== "super_admin") {
      return NextResponse.json(
        { error: "Trimite campaignId sau deliverableId pentru verificarea clipului." },
        { status: 400 },
      );
    }
    const validatedSource = validateAllowedVideoUrl(videoUrl);
    if (validatedSource?.kind === "storage") {
      const db = getSupabaseReadClient();
      if (!db) {
        return NextResponse.json(
          { error: "Baza de date nu este configurată." },
          { status: 503 },
        );
      }
      const { data: matchedDeliv } = await db
        .from("deliverables")
        .select("creator_id, campaign_id")
        .eq("video_url", validatedSource.normalizedUrl)
        .maybeSingle();
      if (!matchedDeliv) {
        if (sessionUser.role !== "super_admin") {
          return NextResponse.json(
            { error: "Contul tău nu are acces aici." },
            { status: 403 },
          );
        }
      } else {
        const { data: campRow } = await db
          .from("campaigns")
          .select("agency_id")
          .eq("id", matchedDeliv.campaign_id)
          .maybeSingle();
        if (!campRow) {
          return NextResponse.json(
            { error: "Campania nu există." },
            { status: 404 },
          );
        }
        const denied = await requireCreatorOrAgency(
          matchedDeliv.creator_id,
          campRow.agency_id,
        );
        if (denied) return denied;
      }
    } else if (!validatedSource && sessionUser.role !== "super_admin") {
      return NextResponse.json(
        { error: "Trimite campaignId sau deliverableId pentru verificarea clipului." },
        { status: 400 },
      );
    }
  }

  const demoSafe = isP3DemoSafe(req);
  const videoHint = `${videoUrl} ${deliverableId ?? ""}`;
  let audit: VideoAuditReport;
  let source: ResponseMeta["source"];
  let usedModel = "fallback";

  if (
    demoSafe ||
    !getGeminiClient() ||
    !checkLiveAiLimit(req, "audit-video", sessionUser.id)
  ) {
    audit = getFallbackAudit(videoHint);
    source = "cache";
  } else {
    const releaseSlot = acquireLiveAiSlot("audit-video");
    if (!releaseSlot) {
      audit = getFallbackAudit(videoHint);
      source = "cache";
    } else {
      try {
        const brief = await resolveBrief({
          providedBrief,
          campaignId,
          deliverableId,
          hint: videoHint,
        });

        const media = inlineFileBuffer
          ? { buffer: inlineFileBuffer, mimeType: inlineFileMime }
          : await loadVideoBuffer(videoUrl);

        if (media) {
          const aiResult = await runGeminiVideoAudit({
            buffer: media.buffer,
            mimeType: media.mimeType,
            brief,
            durationSec,
          });
          if (aiResult) {
            audit = aiResult.report;
            usedModel = aiResult.model;
            source = "live";
          } else {
            audit = getFallbackAudit(videoHint);
            source = "cache";
          }
        } else {
          audit = getFallbackAudit(videoHint);
          source = "cache";
        }
      } catch (err) {
        if (err instanceof InvalidVideoUrlError) {
          return NextResponse.json({ error: err.message }, { status: 400 });
        }
        if (err instanceof PayloadTooLargeError) {
          return NextResponse.json({ error: err.message }, { status: 413 });
        }
        audit = getFallbackAudit(videoHint);
        source = "cache";
      } finally {
        releaseSlot();
      }
    }
  }

  const updatedDb = await persistAuditResult(deliverableId, campaignId, audit);
  const ms = Date.now() - startedAt;

  logP3("audit-video", {
    campaignId: campaignId ?? "none",
    deliverableId: deliverableId ?? "none",
    model: usedModel,
    updatedDb,
    durationMs: ms,
    mode: source,
    overallStatus: audit.overallStatus,
    status: 200,
  });

  const payload: AuditVideoResponse = {
    audit,
    meta: { source, ms },
  };
  return NextResponse.json(payload, { status: 200 });
}
