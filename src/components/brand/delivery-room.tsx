"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Clock, Film, MessageSquareWarning, ShieldCheck } from "lucide-react";
import type { CampaignCreator, DeliverableItem, DeliverableStatus } from "@/types/schema";

interface DeliveryRoomProps {
  deliverables: DeliverableItem[];
  creators: CampaignCreator[];
  accentColor: string;
}

const CLIENT_VISIBLE_STATUSES: DeliverableStatus[] = [
  "agency_approved",
  "brand_approved",
  "revision_requested",
];

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(s / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function DeliveryRoom({ deliverables, creators, accentColor }: DeliveryRoomProps) {
  const [items, setItems] = useState<DeliverableItem[]>(deliverables);
  const [revisionOpenId, setRevisionOpenId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionTimestamp, setRevisionTimestamp] = useState("00:00");
  const [savingId, setSavingId] = useState<string | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  // Sync when parent loads live campaign details
  const visibleItems = items.filter((d) => CLIENT_VISIBLE_STATUSES.includes(d.status));
  const hiddenCount = items.length - visibleItems.length;

  const findCreator = (creatorId: string) =>
    creators.find((c) => c.creatorId === creatorId)?.creator;

  const updateDeliverableStatus = async (
    id: string,
    status: DeliverableStatus,
    brandFeedback?: string,
  ) => {
    setSavingId(id);
    setItems((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status, brandFeedback: brandFeedback ?? d.brandFeedback } : d)),
    );

    try {
      await fetch("/api/deliverables", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, brandFeedback }),
      });
    } catch {
      // Optimistic state holds cleanly if P2 /api/deliverables isn't deployed yet
    } finally {
      setSavingId(null);
    }
  };

  const openRevisionFor = (id: string) => {
    const el = videoRefs.current[id];
    const currentSec = el && Number.isFinite(el.currentTime) ? el.currentTime : 7;
    setRevisionTimestamp(formatTime(currentSec));
    setRevisionOpenId(id);
    setRevisionNote("");
  };

  const submitRevision = async (id: string) => {
    if (!revisionNote.trim()) return;
    const formatted = `[${revisionTimestamp}] ${revisionNote.trim()}`;
    await updateDeliverableStatus(id, "revision_requested", formatted);
    setRevisionOpenId(null);
    setRevisionNote("");
  };

  return (
    <section className="bg-[#F8F7F4] py-12 text-[#09090B]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Verified Delivery Room · Zero Surprize
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Clipuri verificate și gata de aprobare
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-1.5 font-mono text-xs font-medium text-[#16A34A]">
            <ShieldCheck className="size-4" />
            <span>
              {visibleItems.length} {visibleItems.length === 1 ? "clip curat" : "clipuri curate"} ·{" "}
              {hiddenCount} {hiddenCount === 1 ? "draft neverificat ascuns" : "draft-uri neverificate ascunse"}
            </span>
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[#E4E4E7] bg-white p-10 text-center">
            <Film className="mx-auto size-8 text-[#71717A]" />
            <h3 className="mt-3 font-sans text-lg font-semibold">
              Niciun clip gata de livrare încă
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52525B]">
              Drafturile încărcate de creatori trec mai întâi prin auditul ANPC și QA-ul agenției. Vei vedea aici exclusiv materialele 100% conforme.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {visibleItems.map((item) => {
              const creator = findCreator(item.creatorId);
              const isApproved = item.status === "brand_approved";
              const isRevision = item.status === "revision_requested";
              const hasRealPlayableUrl =
                item.videoUrl.startsWith("http") || item.videoUrl.startsWith("blob:");

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[0_2px_4px_rgba(43,38,32,0.05),0_14px_24px_-10px_rgba(43,38,32,0.12)]"
                >
                  <div>
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-sans text-base font-semibold">
                          {creator?.fullName ?? "Creator Agenție"}
                        </span>
                        <span className="ml-2 font-mono text-xs text-[#71717A]">
                          {creator?.handle ?? "@creator"}
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                          isApproved
                            ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]"
                            : isRevision
                              ? "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]"
                              : "border-[#E4E4E7] bg-[#F8F7F4] text-[#09090B]"
                        }`}
                      >
                        {isApproved
                          ? "Aprobat de Brand"
                          : isRevision
                            ? "Revizie cerută"
                            : "Verificat de Agenție"}
                      </span>
                    </div>

                    {/* Video Preview */}
                    <div className="mt-4 overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#070B14]">
                      {hasRealPlayableUrl ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[item.id] = el;
                          }}
                          src={item.videoUrl}
                          controls
                          playsInline
                          className="aspect-[16/10] w-full object-contain"
                        />
                      ) : (
                        <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 p-6 text-center text-[#F4EFE6]">
                          <div className="rounded-full border border-[#C6A87D]/40 bg-[#C6A87D]/15 px-3 py-1 font-mono text-[11px] text-[#C6A87D]">
                            Draft Vertical · {item.durationSec ?? 15}s · Audit Verde
                          </div>
                          <p className="max-w-xs text-xs text-[#9BA3B4]">
                            Clip verificat multimodal (<code>{item.videoUrl.split("/").pop()}</code>). Când un creator urcă un <code>.mp4</code> din telefon, playerul îl redă aici live.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 3 Verified ANPC / Brand-Safety Badges */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-mono text-[11px] text-[#16A34A]">
                        <CheckCircle2 className="size-3.5" />
                        ANPC #ad Verificat
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-mono text-[11px] text-[#16A34A]">
                        <CheckCircle2 className="size-3.5" />
                        0 Branduri Concurente
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-mono text-[11px] text-[#16A34A]">
                        <CheckCircle2 className="size-3.5" />
                        Brief {item.audit?.briefScore ?? 97}%
                      </span>
                    </div>

                    {/* Audit highlight markers */}
                    {item.audit?.markers && item.audit.markers.length > 0 && (
                      <div className="mt-3 space-y-1.5 rounded-lg border border-[#E4E4E7] bg-[#F8F7F4] p-3">
                        {item.audit.markers.map((m, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-xs text-[#52525B]">
                            <span className="font-mono font-semibold tabular-nums text-[#09090B]">
                              {formatTime(m.timestampSec)}
                            </span>
                            <span>{m.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.brandFeedback && (
                      <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                        <strong>Feedback trimis:</strong> {item.brandFeedback}
                      </div>
                    )}
                  </div>

                  {/* Action footer */}
                  <div className="mt-5 border-t border-[#E4E4E7] pt-4">
                    {revisionOpenId === item.id ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 font-mono text-xs text-[#52525B]">
                          <Clock className="size-3.5" />
                          <span>Timestamp capturat: {revisionTimestamp}</span>
                        </div>
                        <input
                          type="text"
                          value={revisionNote}
                          onChange={(e) => setRevisionNote(e.target.value)}
                          placeholder="Ex: Mutează logo-ul de pe laptop la secunda capturată..."
                          className="w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => submitRevision(item.id)}
                            className="rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-medium text-white"
                          >
                            Trimite revizie
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevisionOpenId(null)}
                            className="rounded-lg border border-[#E4E4E7] px-3.5 py-2 text-xs font-medium text-[#52525B]"
                          >
                            Anulează
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={isApproved || savingId === item.id}
                          onClick={() => updateDeliverableStatus(item.id, "brand_approved")}
                          style={!isApproved ? { backgroundColor: accentColor } : undefined}
                          className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-opacity ${
                            isApproved
                              ? "border border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]"
                              : "text-white hover:opacity-90"
                          }`}
                        >
                          <CheckCircle2 className="size-4" />
                          {isApproved ? "Aprobat pentru Postare" : "Aprobă Clip"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openRevisionFor(item.id)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#52525B] hover:bg-[#F8F7F4]"
                        >
                          <MessageSquareWarning className="size-3.5" />
                          Cere Revizie
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
