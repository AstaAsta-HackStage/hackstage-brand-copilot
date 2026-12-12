"use client";
/**
 * A3 · Agency QA Gate. Clips uploaded by creators arrive live; each shows a vertical preview,
 * the AI audit badges (ANPC #ad · competitors · brief score) and two clear actions.
 */
import { Check, Loader2, Undo2, VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getCreator } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import type { AuditSeverity, CampaignCreator, DeliverableItem, DeliverableStatus } from "@/types/schema";
import { AiBadge } from "./ai-badge";
import { card, display, eyebrow } from "./labels";

const DELIVERABLE_LABEL: Record<DeliverableStatus, string> = {
  uploaded: "Încărcat",
  ai_checked: "Verificat de AI",
  agency_approved: "Trimis la brand",
  agency_rejected: "Trimis înapoi",
  brand_approved: "Aprobat de brand",
  revision_requested: "Revizie cerută de brand",
};

const DELIVERABLE_TONE: Record<DeliverableStatus, string> = {
  uploaded: "bg-white/[0.06] text-white/70",
  ai_checked: "bg-brand/25 text-white",
  agency_approved: "bg-brand/25 text-white",
  agency_rejected: "bg-[#D97706]/15 text-[#FBBF24]",
  brand_approved: "bg-[#16A34A]/15 text-[#4ADE80]",
  revision_requested: "bg-[#D97706]/15 text-[#FBBF24]",
};

const SEVERITY: Record<AuditSeverity, { pill: string; dot: string }> = {
  pass: { pill: "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]", dot: "bg-[#16A34A]" },
  warning: { pill: "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]", dot: "bg-[#D97706]" },
  fail: { pill: "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]", dot: "bg-[#DC2626]" },
};

const TO_REVIEW: DeliverableStatus[] = ["uploaded", "ai_checked"];

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

function Badge({ severity, children }: { severity: AuditSeverity; children: React.ReactNode }) {
  return <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium", SEVERITY[severity].pill)}>{children}</span>;
}

function ClipRow({
  item,
  handle,
  fresh,
  onDecide,
}: {
  item: DeliverableItem;
  handle: string;
  fresh: boolean;
  onDecide: (status: DeliverableStatus) => Promise<void>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoError, setVideoError] = useState(false);
  const [busy, setBusy] = useState<DeliverableStatus | null>(null);
  const audit = item.audit;
  const pending = TO_REVIEW.includes(item.status);
  // The creator's phone runs the audit right after upload (~10–30 s). Spin only inside that window, so a clip
  // that never got a report (e.g. seed data) reads "Fără raport AI încă" instead of looking stuck on stage.
  const auditing = useAuditWindow(item.createdAt, pending && !audit);
  const issues = audit?.markers.filter((m) => m.severity !== "pass").sort((a, b) => a.timestampSec - b.timestampSec) ?? [];

  const decide = async (status: DeliverableStatus) => {
    setBusy(status);
    await onDecide(status);
    setBusy(null);
  };

  return (
    <li className={cn(card, "flex flex-col gap-5 p-4 sm:flex-row", fresh && "animate-in fade-in slide-in-from-top-2 ring-2 ring-brand/40 duration-500")}>
      <div className="relative mx-auto aspect-[9/16] w-[132px] shrink-0 sm:mx-0 overflow-hidden rounded-lg bg-[#09090B]">
        {videoError ? (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-white/40">
            <VideoOff className="size-5" />
            <span className="px-2 text-center text-[11px]">Previzualizare indisponibilă</span>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={item.videoUrl}
            controls
            playsInline
            muted
            preload="metadata"
            onError={() => setVideoError(true)}
            className="size-full object-cover"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className={cn(display, "text-[15px] font-medium")}>{handle}</span>
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", DELIVERABLE_TONE[item.status])}>
            {DELIVERABLE_LABEL[item.status]}
          </span>
          {fresh && <span className="font-[family-name:var(--font-ls-mono)] text-[11px] text-[color-mix(in_oklab,var(--brand),white_45%)] uppercase">nou · live</span>}
        </div>

        {audit ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge severity={audit.anpcCompliant ? "pass" : "fail"}>{audit.anpcCompliant ? "ANPC #ad prezent" : "Lipsește #ad (ANPC)"}</Badge>
              <Badge severity={audit.competitorsDetected.length ? "fail" : "pass"}>
                {audit.competitorsDetected.length ? `Concurent: ${audit.competitorsDetected.join(", ")}` : "Fără concurenți în cadru"}
              </Badge>
              <Badge severity={audit.briefScore >= 80 ? "pass" : audit.briefScore >= 60 ? "warning" : "fail"}>
                Brief <span className="font-[family-name:var(--font-ls-mono)] tabular-nums">{audit.briefScore}/100</span>
              </Badge>
              <AiBadge />
            </div>
            {issues.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {issues.slice(0, 3).map((m) => (
                  <li key={`${m.timestampSec}-${m.label}`} className="flex items-center gap-2 text-[13px] leading-snug">
                    <button
                      type="button"
                      title="Sari la secunda asta"
                      onClick={() => {
                        const v = videoRef.current;
                        if (!v) return;
                        v.currentTime = m.timestampSec;
                        void v.play().catch(() => {});
                      }}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 font-[family-name:var(--font-ls-mono)] text-[12px] tabular-nums hover:bg-white/15"
                    >
                      <span className={cn("size-1.5 rounded-full", SEVERITY[m.severity].dot)} />
                      {mmss(m.timestampSec)}
                    </button>
                    <span className="line-clamp-2 text-white/70">{m.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-[#4ADE80]">Nicio problemă găsită de AI.</p>
            )}
          </>
        ) : auditing ? (
          <p className="flex items-center gap-2 text-[13px] text-white/55">
            <Loader2 className="size-3.5 animate-spin text-[color-mix(in_oklab,var(--brand),white_45%)]" /> AI-ul verifică clipul (ANPC, concurenți, brief)…
          </p>
        ) : (
          <p className="text-[13px] text-white/55">{pending ? "Fără raport AI încă." : "Fără raport AI pentru acest clip."}</p>
        )}

        {item.brandFeedback && <p className="text-[13px] text-white/70 italic">„{item.brandFeedback}”</p>}
      </div>

      {pending && (
        <div className="flex w-full shrink-0 flex-col justify-center gap-2 sm:w-[190px]">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("agency_approved")}
            className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand text-sm font-medium text-brand-foreground disabled:opacity-50"
          >
            {busy === "agency_approved" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Aprobă pentru Brand
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("agency_rejected")}
            className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] text-sm font-medium hover:border-white/30 disabled:opacity-50"
          >
            {busy === "agency_rejected" ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
            Trimite înapoi
          </button>
          {audit?.overallStatus === "fail" && <p className="text-center text-[11px] text-[#F87171]">AI-ul a găsit probleme critice</p>}
        </div>
      )}
    </li>
  );
}

export function QaGate({
  items,
  creators,
  live,
  freshIds,
  onSetStatus,
}: {
  items: DeliverableItem[];
  creators: CampaignCreator[];
  live: boolean;
  freshIds: string[];
  onSetStatus: (id: string, status: DeliverableStatus) => Promise<{ ok: boolean; error: string | null }>;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const handleOf = (creatorId: string) =>
    creators.find((c) => c.creatorId === creatorId)?.creator?.handle ?? getCreator(creatorId)?.handle ?? "Creator";

  const byDate = (a: DeliverableItem, b: DeliverableItem) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  const toReview = items.filter((d) => TO_REVIEW.includes(d.status)).sort(byDate);
  const history = items.filter((d) => !TO_REVIEW.includes(d.status)).sort(byDate);

  const decide = (id: string) => async (status: DeliverableStatus) => {
    const { ok, error } = await onSetStatus(id, status);
    // P2's message when it gave one (e.g. 409 "reîncarcă pagina"), ours when the server didn't answer
    setNotice(ok ? null : (error ?? "Nu am putut salva decizia (serverul nu răspunde). Reîncarcă și încearcă din nou."));
  };

  const section = (title: string, list: DeliverableItem[], empty: string) => (
    <section className="flex flex-col gap-3">
      <h2 className={eyebrow}>
        {title} <span className="tabular-nums">({list.length})</span>
      </h2>
      {list.length === 0 ? (
        <p className="text-sm text-white/55">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((d) => (
            <ClipRow key={d.id} item={d} handle={handleOf(d.creatorId)} fresh={freshIds.includes(d.id)} onDecide={decide(d.id)} />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <p className="text-sm text-white/70">Clipurile urcate de creatori apar aici automat, verificate de AI înainte să ajungă la brand.</p>
        <span className="inline-flex items-center gap-2 font-[family-name:var(--font-ls-mono)] text-[11px] text-white/55 uppercase">
          <span className={cn("size-2 rounded-full", live ? "animate-pulse bg-[#16A34A]" : "bg-white/25")} />
          {live ? "Live" : "Offline"}
        </span>
      </div>
      {notice && <p className="text-sm text-[#FBBF24]">{notice}</p>}
      {section("De verificat", toReview, "Niciun clip nou. Când un creator urcă un clip, apare aici instant.")}
      {section("Istoric", history, "Încă nu ai decis pe niciun clip.")}
    </div>
  );
}

const AUDIT_WINDOW_MS = 3 * 60_000;

/** true while a clip without a report is younger than AUDIT_WINDOW_MS; flips to false when the window closes. */
function useAuditWindow(createdAt: string | undefined, waiting: boolean) {
  const until = createdAt ? Date.parse(createdAt) + AUDIT_WINDOW_MS : 0;
  const [open, setOpen] = useState(() => waiting && Date.now() < until);
  useEffect(() => {
    if (!waiting) return;
    const left = until - Date.now();
    const id = requestAnimationFrame(() => setOpen(left > 0));
    if (left <= 0) return () => cancelAnimationFrame(id);
    const t = setTimeout(() => setOpen(false), left);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t);
    };
  }, [until, waiting]);
  return waiting && open;
}
