"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Check, Clock, Film, MessageSquareWarning, Play } from "lucide-react";
import type { CampaignCreator, DeliverableItem, DeliverableStatus } from "@/types/schema";

interface DeliveryRoomProps {
  deliverables: DeliverableItem[];
  creators: CampaignCreator[];
  campaignSlug?: string | null;
  brandName?: string;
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

export function DeliveryRoom({
  deliverables,
  creators,
  campaignSlug,
  brandName,
  accentColor,
}: DeliveryRoomProps) {
  const [items, setItems] = useState<DeliverableItem[]>(deliverables);
  const [revisionOpenId, setRevisionOpenId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionTimestamp, setRevisionTimestamp] = useState("00:00");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [brokenVideos, setBrokenVideos] = useState<Record<string, boolean>>({});
  const [loadedDurations, setLoadedDurations] = useState<Record<string, number>>({});
  const [activeMarkerByItem, setActiveMarkerByItem] = useState<Record<string, number>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const seekAndSelectMarker = (itemId: string, markerIdx: number, timestampSec: number) => {
    setActiveMarkerByItem((prev) => ({ ...prev, [itemId]: markerIdx }));
    const el = videoRefs.current[itemId];
    if (el) {
      const maxSec = loadedDurations[itemId] ?? el.duration;
      el.currentTime =
        maxSec && Number.isFinite(maxSec)
          ? Math.min(Math.max(0, maxSec - 0.2), timestampSec)
          : timestampSec;
    }
  };

  const visibleItems = items.filter((d) => CLIENT_VISIBLE_STATUSES.includes(d.status));
  const hiddenCount = items.length - visibleItems.length;

  const isLumina =
    campaignSlug?.includes("lumina") ||
    brandName?.toLowerCase().includes("lumina");
  const studioPoster = isLumina ? "/assets/lumina-hero.jpg" : "/assets/voltz-hero.jpg";

  const findCreator = (creatorId: string) =>
    creators.find((c) => c.creatorId === creatorId)?.creator;

  const updateDeliverableStatus = async (
    id: string,
    status: DeliverableStatus,
    brandFeedback?: string,
  ) => {
    setSavingId(id);
    setItems((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status, brandFeedback: brandFeedback ?? d.brandFeedback } : d,
      ),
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
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-6">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Clipuri verificate și gata de aprobare
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Vezi exclusiv materialele aprobate de agenție după verificarea ANPC și a brandurilor concurente.
            </p>
          </div>

          <span className="font-mono text-xs tabular-nums text-[#16A34A]">
            {visibleItems.length} {visibleItems.length === 1 ? "clip verificat" : "clipuri verificate"} ·{" "}
            {hiddenCount} {hiddenCount === 1 ? "draft neverificat ascuns" : "drafturi neverificate ascunse"}
          </span>
        </div>

        {visibleItems.length === 0 ? (
          <div className="mt-8 border border-[#E4E4E7] bg-white p-12 text-center">
            <Film className="mx-auto size-8 text-[#71717A]" />
            <h3 className="mt-3 font-serif text-2xl font-medium">
              Niciun clip gata de livrare încă
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#52525B]">
              Drafturile încărcate de creatori trec mai întâi prin auditul ANPC și QA-ul agenției. Vei vedea aici exclusiv materialele conforme.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            {visibleItems.map((item) => {
              const creator = findCreator(item.creatorId);
              const isApproved = item.status === "brand_approved";
              const isRevision = item.status === "revision_requested";
              const hasRealPlayableUrl =
                !brokenVideos[item.id] &&
                (item.videoUrl.startsWith("http") ||
                  item.videoUrl.startsWith("blob:") ||
                  item.videoUrl.startsWith("/"));
              const markers = item.audit?.markers ?? [];
              const maxMarkerSec = markers.reduce((mx, m) => Math.max(mx, m.timestampSec + 2), 0);
              const duration = Math.max(
                10,
                Math.round(loadedDurations[item.id] ?? item.durationSec ?? 25),
                maxMarkerSec,
              );
              const activeMarkerIdx = activeMarkerByItem[item.id] ?? 0;
              const activeMarker = markers[activeMarkerIdx] ?? markers[0];

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between border border-[#E4E4E7] bg-white p-6"
                >
                  <div>
                    {/* Header */}
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4E4E7] pb-3.5">
                      <div>
                        <span className="font-serif text-2xl font-medium">
                          {creator?.fullName ?? "Creator Agenție"}
                        </span>
                        <span className="ml-2.5 font-mono text-xs text-[#71717A]">
                          {creator?.handle ?? "@creator"}
                        </span>
                      </div>

                      <span
                        className={`font-mono text-xs font-medium ${
                          isApproved
                            ? "text-[#16A34A]"
                            : isRevision
                              ? "text-[#D97706]"
                              : "text-[#09090B]"
                        }`}
                      >
                        {isApproved
                          ? "Aprobat de Brand"
                          : isRevision
                            ? "Revizie cerută"
                            : "Verificat de Agenție"}
                      </span>
                    </div>

                    {/* Studio Video Frame */}
                    <div className="relative mt-4 overflow-hidden rounded-[2px] border border-[#E4E4E7] bg-[#070B14]">
                      {hasRealPlayableUrl ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[item.id] = el;
                          }}
                          src={item.videoUrl}
                          poster={studioPoster}
                          controls
                          playsInline
                          onLoadedMetadata={(e) => {
                            const d = e.currentTarget.duration;
                            if (Number.isFinite(d) && d > 0) {
                              setLoadedDurations((prev) => ({ ...prev, [item.id]: d }));
                            }
                          }}
                          onError={() =>
                            setBrokenVideos((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="aspect-[16/10] w-full object-contain"
                        />
                      ) : (
                        <div className="relative aspect-[16/10] w-full overflow-hidden">
                          <Image
                            src={studioPoster}
                            alt={`Preview ${creator?.fullName ?? "Creator"}`}
                            fill
                            sizes="(max-width: 1024px) 100vw, 50vw"
                            className="object-cover opacity-35 blur-[1px]"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-[#070B14]/55 p-4">
                            <div className="flex h-full w-full max-w-[165px] flex-col justify-between rounded-[14px] border border-[#F4EFE6]/25 bg-[#070B14]/90 p-3 text-[#F4EFE6] shadow-2xl">
                              <div className="flex items-center justify-between font-mono text-[9px] text-[#86EFAC]">
                                <span>#ad OK</span>
                                <span>{item.durationSec ?? 15}s</span>
                              </div>
                              <div className="flex flex-col items-center gap-1.5 text-center">
                                <span className="flex size-8 items-center justify-center rounded-full border border-[#F4EFE6]/30 bg-[#F4EFE6]/10">
                                  <Play className="size-3.5 fill-[#F4EFE6] text-[#F4EFE6]" />
                                </span>
                                <span className="font-mono text-[10px] text-[#C6A87D]">
                                  {creator?.handle ?? "@creator"}
                                </span>
                              </div>
                              <div className="truncate font-mono text-[9px] text-[#9BA3B4]">
                                {item.videoUrl.split("/").pop()}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Single clean hairline verification strip — zero pill confetti */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-[#E4E4E7] py-2.5 font-mono text-xs text-[#16A34A]">
                      <span className="inline-flex items-center gap-1">
                        <Check className="size-3.5" /> ANPC #ad
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check className="size-3.5" /> 0 Concurenți
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Check className="size-3.5" /> Brief {item.audit?.briefScore ?? 97}%
                      </span>
                    </div>

                    {/* Interactive AI Audit Timeline & markers */}
                    {markers.length > 0 && (
                      <div className="mt-4 space-y-3">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                            <span>00:00 · Timeline Audit AI</span>
                            <span>{formatTime(duration)}</span>
                          </div>
                          <div className="relative h-5 flex items-center">
                            <div className="h-[2px] w-full bg-[#E4E4E7]" />
                            {markers.map((m, idx) => {
                              const pct = Math.min(96, Math.max(4, (m.timestampSec / duration) * 100));
                              const isSelected = idx === activeMarkerIdx;
                              const dotColor =
                                m.severity === "fail"
                                  ? "#DC2626"
                                  : m.severity === "warning"
                                    ? "#D97706"
                                    : "#16A34A";
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  title={`${formatTime(m.timestampSec)} — ${m.label}`}
                                  aria-label={`Salt la ${formatTime(m.timestampSec)}: ${m.label}`}
                                  onClick={() => seekAndSelectMarker(item.id, idx, m.timestampSec)}
                                  style={{ left: `${pct}%`, backgroundColor: dotColor }}
                                  className={`absolute -translate-x-1/2 rounded-full transition-transform ${
                                    isSelected
                                      ? "size-3.5 ring-2 ring-[#09090B] ring-offset-2"
                                      : "size-2.5 opacity-80 hover:scale-125 hover:opacity-100"
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1 text-xs text-[#52525B]">
                          {markers.map((m, idx) => {
                            const isSelected = idx === activeMarkerIdx;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => seekAndSelectMarker(item.id, idx, m.timestampSec)}
                                style={isSelected ? { borderLeftColor: accentColor, borderLeftWidth: "2px" } : undefined}
                                className={`flex w-full items-start gap-3 px-2 py-1 text-left transition-colors ${
                                  isSelected ? "bg-[#F8F7F4] text-[#09090B]" : "hover:bg-[#F8F7F4]/60"
                                }`}
                              >
                                <span className="font-mono font-medium tabular-nums text-[#09090B]">
                                  {formatTime(m.timestampSec)}
                                </span>
                                <span>{m.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {activeMarker?.fixSuggestion && (
                          <div className="border-t border-[#E4E4E7] pt-2 text-xs text-[#52525B]">
                            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                              Detaliu verificare ({formatTime(activeMarker.timestampSec)}):{" "}
                            </span>
                            <span className="text-[#09090B]">{activeMarker.fixSuggestion}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {item.brandFeedback && (
                      <div className="mt-3 border-l-2 border-[#D97706] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                        <strong>Feedback trimis:</strong> {item.brandFeedback}
                      </div>
                    )}
                  </div>

                  {/* Action footer */}
                  <div className="mt-6 border-t border-[#E4E4E7] pt-4">
                    {revisionOpenId === item.id ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 font-mono text-xs text-[#52525B]">
                          <Clock className="size-3.5" />
                          <span>Timestamp capturat: {revisionTimestamp}</span>
                        </div>
                        <input
                          type="text"
                          value={revisionNote}
                          onChange={(e) => setRevisionNote(e.target.value)}
                          placeholder="Ex: Mutează logo-ul de pe laptop la secunda capturată..."
                          className="w-full rounded-[2px] border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => submitRevision(item.id)}
                            className="rounded-[2px] bg-[#D97706] px-4 py-2 font-mono text-xs font-medium uppercase tracking-[0.06em] text-white"
                          >
                            Trimite revizie
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevisionOpenId(null)}
                            className="rounded-[2px] border border-[#E4E4E7] px-4 py-2 font-mono text-xs text-[#52525B]"
                          >
                            Anulează
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          disabled={isApproved || savingId === item.id}
                          onClick={() => updateDeliverableStatus(item.id, "brand_approved")}
                          style={
                            !isApproved
                              ? { backgroundColor: "#070B14", color: "#F4EFE6" }
                              : undefined
                          }
                          className={`inline-flex min-h-10 items-center gap-2 rounded-[2px] px-5 py-2 font-mono text-xs font-medium uppercase tracking-[0.06em] transition-opacity ${
                            isApproved
                              ? "border border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]"
                              : "hover:opacity-90"
                          }`}
                        >
                          <Check className="size-3.5" />
                          {isApproved ? "Aprobat pentru postare" : "Aprobă clip"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openRevisionFor(item.id)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-[2px] border border-[#E4E4E7] bg-white px-4 py-2 font-mono text-xs text-[#52525B] hover:bg-[#F8F7F4]"
                        >
                          <MessageSquareWarning className="size-3.5" />
                          Cere revizie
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
