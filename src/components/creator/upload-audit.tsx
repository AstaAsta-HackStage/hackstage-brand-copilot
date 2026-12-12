"use client";
/**
 * C3 · Upload & AI Timeline Audit (mobile-first).
 * 1. Video goes browser → Supabase Storage directly (Vercel bodies cap at ~4.5 MB).
 * 2. POST /api/deliverables (P2) registers it; POST /api/audit-video (P3) audits it.
 * 3. Vertical player + coloured timeline markers that seek to marker.timestampSec.
 * 4. "Trimite către Agenție" → PATCH /api/deliverables { status: "ai_checked", audit }.
 */
import { CheckCircle2, Loader2, RotateCcw, Send, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { card, display, eyebrow } from "@/components/agency/labels";
import { fileKey, readCache, writeCache } from "@/components/agency/rerun-cache";
import { useCampaignRealtime } from "@/lib/realtime";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  BUCKETS,
  MAX_VIDEO_BYTES,
  type AuditSeverity,
  type AuditVideoResponse,
  type BriefExtracted,
  type DeliverableItem,
  type DeliverableResponse,
  type UpdateDeliverableRequest,
  type VideoAuditReport,
} from "@/types/schema";

type Phase = "idle" | "uploading" | "auditing" | "done" | "sending" | "sent";

const SEV: Record<AuditSeverity, { bg: string; text: string; label: string }> = {
  fail: { bg: "bg-[#DC2626]", text: "text-[#F87171]", label: "Problemă" },
  warning: { bg: "bg-[#D97706]", text: "text-[#FBBF24]", label: "Atenție" },
  pass: { bg: "bg-[#16A34A]", text: "text-[#4ADE80]", label: "OK" },
};

const CATEGORY: Record<string, string> = { anpc: "ANPC", competitor: "Concurent", brief: "Brief" };

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

const PREVIOUS_LABEL: Partial<Record<DeliverableItem["status"], string>> = {
  uploaded: "În verificare la agenție",
  ai_checked: "În verificare la agenție",
  agency_approved: "Aprobat de agenție · la brand",
  agency_rejected: "Agenția a cerut o refacere",
  brand_approved: "Aprobat de brand · poți posta",
  revision_requested: "Brandul a cerut o revizie",
};

async function uploadToStorage(file: File, campaignId: string, creatorId: string): Promise<string | null> {
  try {
    const supabase = createBrowserSupabase();
    const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
    const path = `${campaignId}/${creatorId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKETS.deliverables).upload(path, file, { contentType: file.type, upsert: false });
    if (error) return null;
    return supabase.storage.from(BUCKETS.deliverables).getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

async function registerDeliverable(body: { campaignId: string; creatorId: string; videoUrl: string; durationSec?: number }) {
  try {
    const res = await fetch("/api/deliverables", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return ((await res.json()) as DeliverableResponse).deliverable ?? null;
  } catch {
    return null;
  }
}

async function runAudit(input: { file: File; videoUrl: string | null; brief: BriefExtracted | null; campaignId: string; deliverableId?: string; durationSec?: number }) {
  let res: Response;
  if (input.videoUrl) {
    res = await fetch("/api/audit-video", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        videoUrl: input.videoUrl,
        brief: input.brief ?? undefined,
        campaignId: input.campaignId,
        deliverableId: input.deliverableId,
        durationSec: input.durationSec,
      }),
    });
  } else {
    const form = new FormData();
    form.set("file", input.file);
    form.set("campaignId", input.campaignId);
    if (input.brief) form.set("brief", JSON.stringify(input.brief));
    res = await fetch("/api/audit-video", { method: "POST", body: form });
  }
  if (!res.ok) throw new Error(`audit ${res.status}`);
  return ((await res.json()) as AuditVideoResponse).audit;
}

const readDuration = (file: File) =>
  new Promise<number | undefined>((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      resolve(Number.isFinite(v.duration) ? v.duration : undefined);
      URL.revokeObjectURL(v.src);
    };
    v.onerror = () => resolve(undefined);
    v.src = URL.createObjectURL(file);
  });

export function UploadAudit({
  campaignId,
  creatorId,
  brief,
  previous,
}: {
  campaignId: string;
  creatorId: string;
  brief: BriefExtracted | null;
  previous?: DeliverableItem;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reportRef = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [audit, setAudit] = useState<VideoAuditReport | null>(null);
  const [deliverableId, setDeliverableId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeMarker, setActiveMarker] = useState<number | null>(null);
  // Live decision on the clip this creator just sent (agency / brand approve, redo asked): no refresh needed.
  const [sentStatus, setSentStatus] = useState<DeliverableItem["status"] | null>(null);
  useCampaignRealtime(campaignId, (change) => {
    if (change.type !== "deliverable" || change.event === "DELETE") return;
    if (change.data.creatorId !== creatorId || (deliverableId && change.data.id !== deliverableId)) return;
    setSentStatus(change.data.status);
  });

  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);
  useEffect(() => {
    if (audit) reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [audit]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    if (!["video/mp4", "video/quicktime"].includes(file.type)) return setError("Alege un clip .mp4 sau .mov.");
    if (file.size > MAX_VIDEO_BYTES) return setError("Clipul are peste 30 MB. Exportă-l la o calitate mai mică.");

    setAudit(null);
    setActiveMarker(null);
    setLocalUrl(URL.createObjectURL(file));
    setPhase("uploading");

    const [durationSec, hash] = await Promise.all([readDuration(file), fileKey(file)]);
    const cacheKey = `${campaignId}:${hash}`;
    if (durationSec) setDuration(durationSec);
    const videoUrl = await uploadToStorage(file, campaignId, creatorId);
    const deliverable = videoUrl ? await registerDeliverable({ campaignId, creatorId, videoUrl, durationSec }) : null;
    setDeliverableId(deliverable?.id);

    setPhase("auditing");
    // Same clip for the same campaign again: reuse its AI report (the Gemini video audit is the costliest call).
    // "Trimite către Agenție" still PATCHes this report onto the new deliverable, so the agency sees it as usual.
    const cachedAudit = readCache<VideoAuditReport>("audit", cacheKey);
    if (cachedAudit) {
      setAudit(cachedAudit);
      setNotice("Același clip ca înainte: am refolosit raportul AI deja generat.");
      setPhase("done");
      return;
    }
    try {
      const report = await runAudit({ file, videoUrl, brief, campaignId, deliverableId: deliverable?.id, durationSec });
      writeCache("audit", cacheKey, report);
      setAudit(report);
      setPhase("done");
    } catch {
      setPhase("idle");
      setError("Verificarea AI n-a mers acum. Mai încearcă o dată.");
    }
  }

  async function sendToAgency() {
    if (!audit) return;
    setPhase("sending");
    let ok = false;
    if (deliverableId) {
      try {
        const res = await fetch("/api/deliverables", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: deliverableId, status: "ai_checked", audit } satisfies UpdateDeliverableRequest),
        });
        ok = res.ok;
      } catch {
        ok = false;
      }
    }
    setPhase("sent");
    if (!ok) setNotice("Clipul e verificat, dar serverul de livrabile nu răspunde încă. Agenția îl va vedea după ce e pornit.");
  }

  const seek = (sec: number, i: number) => {
    const v = videoRef.current;
    setActiveMarker(i);
    if (!v) return;
    v.scrollIntoView({ behavior: "smooth", block: "start" });
    v.currentTime = sec;
    void v.play().catch(() => {});
  };

  const markers = audit ? [...audit.markers].sort((a, b) => a.timestampSec - b.timestampSec) : [];
  const timelineLength = Math.max(duration, ...markers.map((m) => m.timestampSec + 1), 1);
  const busy = phase === "uploading" || phase === "auditing" || phase === "sending";
  const issues = markers.filter((m) => m.severity !== "pass").length;

  return (
    <div className="flex flex-col gap-4 pb-28 lg:pb-0">
      {previous && phase === "idle" && !localUrl && (
        <section className={cn(card, "flex flex-col gap-1 p-4")}>
          <span className={eyebrow}>Ultimul clip trimis</span>
          <span className="text-[15px] font-medium">{PREVIOUS_LABEL[previous.status] ?? previous.status}</span>
          {previous.audit && previous.audit.markers.some((m) => m.severity === "fail") && (
            <span className="text-[13px] text-white/70">
              De refăcut la{" "}
              {previous.audit.markers
                .filter((m) => m.severity === "fail")
                .sort((a, b) => a.timestampSec - b.timestampSec)
                .map((m) => mmss(m.timestampSec))
                .join(", ")}
            </span>
          )}
        </section>
      )}

      {localUrl ? (
        <div
          className={cn(
            "relative mx-auto aspect-[9/16] w-full scroll-mt-32 overflow-hidden rounded-[20px] bg-[#09090B]",
            audit ? "max-w-[240px]" : "max-w-[300px]",
          )}
        >
          <video
            ref={videoRef}
            className="size-full scroll-mt-32 object-contain"
            src={localUrl}
            controls
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
          />
          {(phase === "uploading" || phase === "auditing") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 px-6 text-center text-white">
              <Loader2 className="size-6 animate-spin" />
              <span className="text-sm font-medium">{phase === "uploading" ? "Se încarcă clipul…" : "AI-ul verifică #ad, concurenții și brief-ul…"}</span>
              <span className="text-xs text-white/70">durează ~10 secunde</span>
            </div>
          )}
        </div>
      ) : (
        <section className={cn(card, "flex flex-col items-center gap-2 p-8 text-center")}>
          <Upload className="size-7 text-white/55" />
          <p className={cn(display, "text-lg font-semibold")}>Încarcă clipul filmat</p>
          <p className="text-sm text-white/70">Îl verificăm automat înainte să ajungă la agenție: #ad, produse rivale și mesajele din brief.</p>
        </section>
      )}

      {audit && (
        <section ref={reportRef} className={cn(card, "flex scroll-mt-32 flex-col gap-4 p-4")}>
          <div className="flex items-center justify-between">
            <span className={eyebrow}>Raport AI pe secunde</span>
            <span className={cn("text-sm font-medium", issues ? "text-[#F87171]" : "text-[#4ADE80]")}>
              {issues ? `${issues} de corectat` : "Totul e în regulă"}
            </span>
          </div>

          <div className="relative h-10" role="group" aria-label="Timeline audit">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
            {markers.map((m, i) => (
              <button
                key={`${m.timestampSec}-${i}`}
                type="button"
                aria-label={`${mmss(m.timestampSec)} · ${m.label}`}
                onClick={() => seek(m.timestampSec, i)}
                style={{ left: `${Math.min(100, (m.timestampSec / timelineLength) * 100)}%` }}
                className="absolute top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              >
                <span className={cn("size-4 rounded-full ring-4 ring-white", SEV[m.severity].bg, activeMarker === i && "scale-125")} />
              </button>
            ))}
          </div>

          <ul className="flex flex-col gap-2">
            {markers.map((m, i) => (
              <li key={`${m.label}-${i}`}>
                <button
                  type="button"
                  onClick={() => seek(m.timestampSec, i)}
                  className={cn(
                    "flex w-full gap-3 rounded-lg p-2.5 text-left transition-colors",
                    activeMarker === i ? "bg-white/[0.06]" : "hover:bg-[#15161C]",
                  )}
                >
                  <span className="flex flex-col items-center gap-1">
                    <span className="font-[family-name:var(--font-ls-mono)] text-xs tabular-nums">{mmss(m.timestampSec)}</span>
                    <span className={cn("size-2 rounded-full", SEV[m.severity].bg)} />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm leading-snug font-medium">
                      <span className={SEV[m.severity].text}>{CATEGORY[m.category] ?? m.category}</span> · {m.label}
                    </span>
                    {m.severity !== "pass" && <span className="text-[13px] leading-snug text-white/70">{m.fixSuggestion}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {phase === "sent" && (
        <section className={cn(card, "flex items-start gap-3 p-4")}>
          <CheckCircle2 className={cn("mt-0.5 size-5 shrink-0", sentStatus === "agency_rejected" || sentStatus === "revision_requested" ? "text-[#FBBF24]" : "text-[#4ADE80]")} />
          <div className="flex flex-col gap-1" aria-live="polite">
            <span className="font-medium">
              {sentStatus && sentStatus !== "uploaded" && sentStatus !== "ai_checked" ? PREVIOUS_LABEL[sentStatus] : "Trimis către agenție"}
            </span>
            <span className="text-[13px] text-white/70">
              {sentStatus === "brand_approved"
                ? "Poți posta clipul."
                : sentStatus === "agency_rejected" || sentStatus === "revision_requested"
                  ? "Încarcă o versiune nouă cu corecturile cerute."
                  : "Statusul se actualizează aici, live, când agenția și brandul decid."}
            </span>
          </div>
        </section>
      )}
      {notice && <p className="text-[13px] text-[#FBBF24]">{notice}</p>}
      {error && <p className="text-sm text-[#F87171]">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* Sticky primary bar (DESIGN.md §4.3) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-black/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="mx-auto flex max-w-[408px] gap-2 lg:mx-0">
          {audit && phase !== "sent" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                aria-label="Încarcă alt clip"
                className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0C10] disabled:opacity-50"
              >
                <RotateCcw className="size-5" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={sendToAgency}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-medium text-brand-foreground disabled:opacity-50"
              >
                {phase === "sending" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Trimite către Agenție
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-medium text-brand-foreground disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {phase === "sent" ? "Încarcă alt clip" : "Încarcă video din galerie"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
