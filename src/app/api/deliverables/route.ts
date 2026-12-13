import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAgencyAccess, requireBrandAccess, requireCreatorOrAgency } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { fromUpdateDeliverable, toDeliverableItem, type DeliverableRow } from "@/lib/supabase/mappers";
import {
  BUCKETS,
  CreateDeliverableFieldsSchema,
  MAX_VIDEO_BYTES,
  UpdateDeliverableRequestSchema,
  type ApiError,
  type DeliverableResponse,
  type DeliverableStatus,
  type UpdateDeliverableRequest,
} from "@/types/schema";
import { dbDeadline } from "../campaigns/db-deadline";

/**
 * Review flow for one clip. P3's /api/audit-video writes `ai_checked` itself; the agency may also
 * decide on a clip whose AI check never ran (P4's QA gate offers both buttons on `uploaded`).
 */
const DELIVERABLE_TRANSITIONS: Record<DeliverableStatus, DeliverableStatus[]> = {
  uploaded: ["ai_checked", "agency_approved", "agency_rejected"],
  ai_checked: ["agency_approved", "agency_rejected"],
  agency_approved: ["brand_approved", "revision_requested"],
  agency_rejected: [],
  brand_approved: [],
  revision_requested: ["uploaded"],
};

const VIDEO_EXTENSIONS: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov" };

const CreateFromUrlSchema = CreateDeliverableFieldsSchema.extend({
  videoUrl: z.url({ protocol: /^https?$/ }),
  durationSec: z.number().positive().optional(),
});

const DurationFieldSchema = z.coerce.number().positive().optional();

/**
 * Who may make a change: the agency decides on clips, the clip's creator (or the agency) saves the AI check and
 * re-uploads, and the brand's account approves or asks for a revision (and leaves feedback) in the Delivery Room.
 */
function actorFor(req: UpdateDeliverableRequest, from: DeliverableStatus): "agency" | "creator" | "brand" {
  const to = req.status && req.status !== from ? req.status : undefined;
  if (to === "agency_approved" || to === "agency_rejected") return "agency";
  if (req.audit !== undefined || to === "ai_checked" || to === "uploaded") return "creator";
  return "brand";
}

/** `campaigns(agency_id)` embedded through the foreign key: one row, or null when the campaign is gone. */
const agencyOf = (row: { campaigns: unknown }) => (row.campaigns as { agency_id: string } | null)?.agency_id ?? "";

function badRequest(error: string, details?: unknown) {
  return NextResponse.json<ApiError>({ error, ...(details ? { details } : {}) }, { status: 400 });
}

/**
 * POST /api/deliverables
 * - JSON { campaignId, creatorId, videoUrl, durationSec? }: the browser already uploaded to Storage
 *   (route bodies on Vercel stop at ~4.5 MB, clips go up to 30 MB).
 * - multipart { file, campaignId, creatorId, durationSec? }: small files, uploaded here.
 */
export async function POST(request: NextRequest) {
  const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false;

  let fields: z.infer<typeof CreateDeliverableFieldsSchema>;
  let durationSec: number | undefined;
  let videoUrl: string | undefined;
  let file: File | undefined;

  if (isMultipart) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return badRequest("Nu am putut citi fișierul încărcat");
    }
    const parsed = CreateDeliverableFieldsSchema.safeParse({
      campaignId: form.get("campaignId"),
      creatorId: form.get("creatorId"),
    });
    if (!parsed.success) return badRequest("Datele clipului sunt invalide", z.flattenError(parsed.error).fieldErrors);
    const duration = DurationFieldSchema.safeParse(form.get("durationSec") || undefined);
    if (!duration.success) return badRequest("durationSec trebuie să fie un număr pozitiv");

    const upload = form.get("file");
    if (!(upload instanceof File) || upload.size === 0) return badRequest("Atașează clipul în câmpul `file`");
    if (!VIDEO_EXTENSIONS[upload.type]) return badRequest("Sunt acceptate doar clipuri MP4 sau MOV");
    if (upload.size > MAX_VIDEO_BYTES) {
      return badRequest(`Clipul depășește ${MAX_VIDEO_BYTES / 1024 / 1024} MB`);
    }

    fields = parsed.data;
    durationSec = duration.data;
    file = upload;
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest("Corpul cererii trebuie să fie JSON sau multipart/form-data");
    }
    const parsed = CreateFromUrlSchema.safeParse(body);
    if (!parsed.success) return badRequest("Datele clipului sunt invalide", z.flattenError(parsed.error).fieldErrors);
    ({ videoUrl, durationSec, ...fields } = parsed.data);
    // The AI audit downloads this link on the server, so only clips uploaded to our bucket are accepted.
    const bucketUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKETS.deliverables}/`;
    if (!URL.parse(videoUrl)?.href.startsWith(bucketUrl)) {
      return badRequest(`videoUrl trebuie să fie un fișier încărcat în bucket-ul ${BUCKETS.deliverables}`);
    }
  }

  let supabase: ReturnType<typeof createAdminSupabase> | undefined;
  let uploadedPath: string | undefined;
  try {
    supabase = createAdminSupabase();
    const { data: member, error: memberError } = await supabase
      .from("campaign_creators")
      .select("id, campaigns(agency_id)")
      .eq("campaign_id", fields.campaignId)
      .eq("creator_id", fields.creatorId)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (memberError) throw memberError;
    if (!member) {
      return NextResponse.json<ApiError>({ error: "Creatorul nu face parte din campanie" }, { status: 404 });
    }
    const denied = await requireCreatorOrAgency(fields.creatorId, agencyOf(member));
    if (denied) return denied;

    if (file) {
      uploadedPath = `${fields.campaignId}/${fields.creatorId}/${crypto.randomUUID()}.${VIDEO_EXTENSIONS[file.type]}`;
      const { error: uploadError } = await supabase.storage
        .from(BUCKETS.deliverables)
        .upload(uploadedPath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      videoUrl = supabase.storage.from(BUCKETS.deliverables).getPublicUrl(uploadedPath).data.publicUrl;
    }

    const { data, error } = await supabase
      .from("deliverables")
      .insert({
        campaign_id: fields.campaignId,
        creator_id: fields.creatorId,
        video_url: videoUrl,
        duration_sec: durationSec ?? null,
        status: "uploaded",
      })
      .select("*")
      .abortSignal(dbDeadline())
      .single();
    if (error) throw error;

    return NextResponse.json<DeliverableResponse>(
      { deliverable: toDeliverableItem(data as DeliverableRow) },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/deliverables] failed to create deliverable", { ...fields, uploadedPath, err });
    if (supabase && uploadedPath) {
      const { error: removeError } = await supabase.storage.from(BUCKETS.deliverables).remove([uploadedPath]);
      if (removeError) console.error("[api/deliverables] orphaned upload", { uploadedPath, removeError });
    }
    return NextResponse.json<ApiError>({ error: "Nu am putut salva clipul" }, { status: 502 });
  }
}

/** PATCH /api/deliverables: AI audit result (P3 via P4), agency decision (P4) or brand decision (P5). */
export async function PATCH(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Corpul cererii trebuie să fie JSON");
  }
  const parsed = UpdateDeliverableRequestSchema.safeParse(body);
  if (!parsed.success) return badRequest("Actualizare invalidă", z.flattenError(parsed.error).fieldErrors);
  const req = parsed.data;
  if (req.status === undefined && req.audit === undefined && req.brandFeedback === undefined) {
    return badRequest("Nimic de actualizat: trimite status, audit sau brandFeedback");
  }

  try {
    const supabase = createAdminSupabase();
    const { data: current, error: readError } = await supabase
      .from("deliverables")
      .select("status, campaign_id, creator_id, campaigns(agency_id)")
      .eq("id", req.id)
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (readError) throw readError;
    if (!current) return NextResponse.json<ApiError>({ error: "Clipul nu există" }, { status: 404 });

    // deliverables.status has a CHECK constraint on the same values, so the cast is safe.
    const from = current.status as DeliverableStatus;
    // Same status is not a move: it lets a re-run audit or new feedback be saved without a transition.
    if (req.status && req.status !== from && !DELIVERABLE_TRANSITIONS[from].includes(req.status)) {
      return NextResponse.json<ApiError>(
        {
          error: `Clipul nu poate face pasul ăsta acum. Reîncarcă pagina ca să vezi statusul actual.`,
          details: { from, to: req.status, allowed: DELIVERABLE_TRANSITIONS[from] },
        },
        { status: 409 },
      );
    }

    const actor = actorFor(req, from);
    const denied =
      actor === "agency"
        ? await requireAgencyAccess(agencyOf(current))
        : actor === "creator"
          ? await requireCreatorOrAgency(current.creator_id, agencyOf(current))
          : await requireBrandAccess(current.campaign_id);
    if (denied) return denied;

    // Matching on the old status too means a concurrent decision can't be silently overwritten.
    const { data: updated, error: updateError } = await supabase
      .from("deliverables")
      .update(fromUpdateDeliverable(req))
      .eq("id", req.id)
      .eq("status", from)
      .select("*")
      .abortSignal(dbDeadline())
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      return NextResponse.json<ApiError>(
        { error: "Clipul s-a schimbat între timp. Reîncarcă pagina și încearcă din nou." },
        { status: 409 },
      );
    }

    return NextResponse.json<DeliverableResponse>({ deliverable: toDeliverableItem(updated as DeliverableRow) });
  } catch (err) {
    console.error("[api/deliverables] failed to update deliverable", { id: req.id, status: req.status, err });
    return NextResponse.json<ApiError>({ error: "Nu am putut actualiza clipul" }, { status: 502 });
  }
}
