"use client";
/**
 * A3 · Agency QA Gate. Clips uploaded by creators arrive live; each shows a vertical preview,
 * the AI audit badges (ANPC #ad · competitors · brief score) and two clear actions.
 */
import { Check, Loader2, Undo2, VideoOff } from "lucide-react";
import { useRef, useState } from "react";
import { getCreator } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import type { AuditSeverity, CampaignCreator, DeliverableItem, DeliverableStatus } from "@/types/schema";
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
  uploaded: "bg-[#F4F4F5] text-[#52525B]",
  ai_checked: "bg-brand/10 text-brand",
  agency_approved: "bg-brand/10 text-brand",
  agency_rejected: "bg-[#FFFBEB] text-[#D97706]",
  brand_approved: "bg-[#F0FDF4] text-[#16A34A]",
  revision_requested: "bg-[#FFFBEB] text-[#D97706]",
};

const SEVERITY: Record<AuditSeverity, { pill: string; dot: string }> = {
  pass: { pill: "border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]", dot: "bg-[#16A34A]" },
  warning: { pill: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]", dot: "bg-[#D97706]" },
  fail: { pill: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]", dot: "bg-[#DC2626]" },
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
  const issues = audit?.markers.filter((m) => m.severity !== "pass").sort((a, b) => a.timestampSec - b.timestampSec) ?? [];

  const decide = async (status: DeliverableStatus) => {
    setBusy(status);
    await onDecide(status);
    setBusy(null);
  };

  return (
    <li className={cn(card, "flex gap-5 p-4", fresh && "animate-in fade-in slide-in-from-top-2 ring-2 ring-brand/40 duration-500")}>
      <div className="relative aspect-[9/16] w-[132px] shrink-0 overflow-hidden rounded-lg bg-[#09090B]">
        {videoError ? (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-[#9BA3B4]">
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
          {fresh && <span className="font-mono text-[11px] text-brand uppercase">nou · live</span>}
        </div>

        {audit ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge severity={audit.anpcCompliant ? "pass" : "fail"}>{audit.anpcCompliant ? "ANPC #ad prezent" : "Lipsește #ad (ANPC)"}</Badge>
              <Badge severity={audit.competitorsDetected.length ? "fail" : "pass"}>
                {audit.competitorsDetected.length ? `Concurent: ${audit.competitorsDetected.join(", ")}` : "Fără concurenți în cadru"}
              </Badge>
              <Badge severity={audit.briefScore >= 80 ? "pass" : audit.briefScore >= 60 ? "warning" : "fail"}>
                Brief <span className="font-mono tabular-nums">{audit.briefScore}/100</span>
              </Badge>
            </div>
            {issues.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {issues.slice(0, 3).map((m) => (
                  <li key={`${m.timestampSec}-${m.label}`} className="flex items-start gap-2 text-[13px] leading-snug">
                    <button
                      type="button"
                      title="Sari la secunda asta"
                      onClick={() => {
                        const v = videoRef.current;
                        if (!v) return;
                        v.currentTime = m.timestampSec;
                        void v.play().catch(() => {});
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[11px] tabular-nums hover:bg-[#E4E4E7]"
                    >
                      <span className={cn("size-1.5 rounded-full", SEVERITY[m.severity].dot)} />
                      {mmss(m.timestampSec)}
                    </button>
                    <span className="line-clamp-2 text-[#52525B]">{m.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-[#16A34A]">Nicio problemă găsită de AI.</p>
            )}
          </>
        ) : pending ? (
          <p className="flex items-center gap-2 text-[13px] text-[#71717A]">
            <Loader2 className="size-3.5 animate-spin text-brand" /> AI-ul verifică clipul (ANPC, concurenți, brief)…
          </p>
        ) : (
          <p className="text-[13px] text-[#71717A]">Fără raport AI pentru acest clip.</p>
        )}

        {item.brandFeedback && <p className="text-[13px] text-[#52525B] italic">„{item.brandFeedback}”</p>}
      </div>

      {pending && (
        <div className="flex w-[190px] shrink-0 flex-col justify-center gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("agency_approved")}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-brand-foreground disabled:opacity-50"
          >
            {busy === "agency_approved" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Aprobă pentru Brand
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("agency_rejected")}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#E4E4E7] bg-white text-sm font-medium hover:border-[#A1A1AA] disabled:opacity-50"
          >
            {busy === "agency_rejected" ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
            Trimite înapoi
          </button>
          {audit?.overallStatus === "fail" && <p className="text-center text-[11px] text-[#DC2626]">AI-ul a găsit probleme critice</p>}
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
  onSetStatus: (id: string, status: DeliverableStatus) => Promise<boolean>;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const handleOf = (creatorId: string) =>
    creators.find((c) => c.creatorId === creatorId)?.creator?.handle ?? getCreator(creatorId)?.handle ?? "Creator";

  const byDate = (a: DeliverableItem, b: DeliverableItem) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  const toReview = items.filter((d) => TO_REVIEW.includes(d.status)).sort(byDate);
  const history = items.filter((d) => !TO_REVIEW.includes(d.status)).sort(byDate);

  const decide = (id: string) => async (status: DeliverableStatus) => {
    const ok = await onSetStatus(id, status);
    setNotice(ok ? null : "Nu am putut salva decizia (clipul s-a schimbat între timp sau serverul nu răspunde). Reîncarcă și încearcă din nou.");
  };

  const section = (title: string, list: DeliverableItem[], empty: string) => (
    <section className="flex flex-col gap-3">
      <h2 className={eyebrow}>
        {title} <span className="tabular-nums">({list.length})</span>
      </h2>
      {list.length === 0 ? (
        <p className="text-sm text-[#71717A]">{empty}</p>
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
        <p className="text-sm text-[#52525B]">Clipurile urcate de creatori apar aici automat, verificate de AI înainte să ajungă la brand.</p>
        <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#71717A] uppercase">
          <span className={cn("size-2 rounded-full", live ? "animate-pulse bg-[#16A34A]" : "bg-[#D4D4D8]")} />
          {live ? "Live" : "Offline"}
        </span>
      </div>
      {notice && <p className="text-sm text-[#D97706]">{notice}</p>}
      {section("De verificat", toReview, "Niciun clip nou. Când un creator urcă un clip, apare aici instant.")}
      {section("Istoric", history, "Încă nu ai decis pe niciun clip.")}
    </div>
  );
}
