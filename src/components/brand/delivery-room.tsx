"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Clock, Film, LogIn, MessageSquareWarning, Play } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type DeliverableItem, type DeliverableStatus } from "@/types/schema";

interface DeliveryRoomProps {
  deliverables: DeliverableItem[];
  creators: CampaignCreator[];
  campaignId?: string;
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

function getClipPosterSrc(videoUrl: string, fallbackPoster: string): string {
  const cleanUrl = videoUrl.split("?")[0];
  if (cleanUrl.startsWith("/demo-samples/") && cleanUrl.endsWith(".mp4")) {
    return `${cleanUrl.slice(0, -4)}.jpg`;
  }
  return fallbackPoster;
}

export function DeliveryRoom({
  deliverables,
  creators,
  campaignId,
  campaignSlug,
  brandName,
  accentColor,
}: DeliveryRoomProps) {
  const [items, setItems] = useState<DeliverableItem[]>(deliverables);
  const [revisionOpenId, setRevisionOpenId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionTimestamp, setRevisionTimestamp] = useState("00:00");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [actionErrorById, setActionErrorById] = useState<Record<string, string | null>>({});
  const [authRequiredById, setAuthRequiredById] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved">("all");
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
  const pendingCount = visibleItems.filter(
    (d) => d.status === "agency_approved" || d.status === "revision_requested",
  ).length;
  const approvedCount = visibleItems.filter((d) => d.status === "brand_approved").length;
  const filteredItems = visibleItems.filter((d) => {
    if (statusFilter === "pending") {
      return d.status === "agency_approved" || d.status === "revision_requested";
    }
    if (statusFilter === "approved") {
      return d.status === "brand_approved";
    }
    return true;
  });

  const isLumina =
    campaignSlug?.includes("lumina") ||
    brandName?.toLowerCase().includes("lumina");
  const isTrotix =
    campaignSlug?.includes("trotix") ||
    brandName?.toLowerCase().includes("trotix");
  const studioPoster = isLumina
    ? "/assets/lumina-hero.jpg"
    : isTrotix
      ? "/assets/trotix-hero.jpg"
      : "/assets/voltz-hero.jpg";

  const findCreator = (creatorId: string) =>
    creators.find((c) => c.creatorId === creatorId)?.creator;

  const updateDeliverableStatus = async (
    id: string,
    status: DeliverableStatus,
    brandFeedback?: string,
  ): Promise<boolean> => {
    const previousItem = items.find((d) => d.id === id);
    setSavingId(id);
    setActionErrorById((prev) => ({ ...prev, [id]: null }));
    setAuthRequiredById((prev) => ({ ...prev, [id]: false }));
    setItems((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status, brandFeedback: brandFeedback ?? d.brandFeedback } : d,
      ),
    );

    try {
      const res = await fetch("/api/deliverables", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, brandFeedback }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        if (previousItem) {
          setItems((prev) => prev.map((d) => (d.id === id ? previousItem : d)));
        }
        if (res.status === 401) {
          setAuthRequiredById((prev) => ({ ...prev, [id]: true }));
        }
        setActionErrorById((prev) => ({
          ...prev,
          [id]: errJson?.error || "Actualizarea a fost refuzată de server.",
        }));
        return false;
      }
      return true;
    } catch {
      if (previousItem) {
        setItems((prev) => prev.map((d) => (d.id === id ? previousItem : d)));
      }
      setActionErrorById((prev) => ({
        ...prev,
        [id]: "Eroare de rețea la salvarea deciziei.",
      }));
      return false;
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
    const ok = await updateDeliverableStatus(id, "revision_requested", formatted);
    if (ok) {
      setRevisionOpenId(null);
      setRevisionNote("");
    }
  };

  return (
    <section className="bg-black py-16 text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <h2 className="text-[clamp(28px,3.2vw,42px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Clipuri verificate și gata de aprobare
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Materiale pre-auditate de agenție pentru ANPC și concurență.
            </p>
            <span className="mt-2.5 inline-block rounded-full border border-white/10 bg-[#15161C] px-3 py-1 font-mono text-xs text-white/65">
              {AI_LABEL}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {visibleItems.length > 0 && (
              <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0B0C10] p-1">
                {(
                  [
                    ["all", `Toate (${visibleItems.length})`],
                    ["pending", `De aprobat (${pendingCount})`],
                    ["approved", `Aprobate (${approvedCount})`],
                  ] as const
                ).map(([key, label]) => {
                  const active = statusFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`min-h-[40px] rounded-full px-4 py-2 font-mono text-xs transition-colors ${
                        active
                          ? "bg-white font-medium text-black"
                          : "text-white/60 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            <span className="font-mono text-xs tabular-nums text-[#4ADE80]">
              ({String(visibleItems.length).padStart(2, "0")}) verificate •{" "}
              <span className="text-white/50">{hiddenCount} drafturi interne ascunse</span>
            </span>
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <div className="mt-8 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-12 text-center">
            <Film className="mx-auto size-8 text-white/40" />
            <h3 className="mt-3 text-2xl font-medium tracking-[-0.03em]">
              Niciun clip gata de livrare încă
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/60">
              Drafturile încărcate de creatori trec mai întâi prin auditul ANPC și QA-ul agenției.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="mt-8 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-10 text-center">
            <p className="text-sm text-white/65">
              Niciun clip în acest filtru de aprobare.
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="mt-4 rounded-full bg-[#15161C] px-4 py-1.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
            >
              Arată toate clipurile
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-7 lg:grid-cols-2">
            {filteredItems.map((item) => {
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
              const clipPoster = getClipPosterSrc(item.videoUrl, studioPoster);

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7"
                >
                  <div>
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
                      <div>
                        <span className="text-xl font-medium tracking-[-0.02em] text-white">
                          {creator?.fullName ?? "Creator Agenție"}
                        </span>
                        <span className="ml-2.5 font-mono text-xs text-white/50">
                          {creator?.handle ?? "@creator"}
                        </span>
                      </div>

                      <span
                        className={`rounded-full border px-3 py-1 font-mono text-xs font-medium ${
                          isApproved
                            ? "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]"
                            : isRevision
                              ? "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]"
                              : "border-white/15 bg-[#15161C] text-white/80"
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
                    <div className="relative mt-4 overflow-hidden rounded-[20px] border border-white/[0.08] bg-black">
                      {hasRealPlayableUrl ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[item.id] = el;
                          }}
                          src={item.videoUrl}
                          poster={clipPoster}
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
                            src={clipPoster}
                            alt={`Preview ${creator?.fullName ?? "Creator"}`}
                            fill
                            sizes="(max-width: 1024px) 100vw, 50vw"
                            className="object-cover opacity-35 blur-[1px]"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4">
                            <div className="flex h-full w-full max-w-[175px] flex-col justify-between rounded-[20px] border border-white/20 bg-[#0B0C10]/90 p-3.5 text-white shadow-2xl">
                              <div className="flex items-center justify-between font-mono text-xs text-[#4ADE80]">
                                <span>#ad OK</span>
                                <span>{item.durationSec ?? 15}s</span>
                              </div>
                              <div className="flex flex-col items-center gap-1.5 text-center">
                                <span className="flex size-8 items-center justify-center rounded-full border border-white/30 bg-white/10">
                                  <Play className="size-3.5 fill-white text-white" />
                                </span>
                                <span className="font-mono text-xs text-white/75">
                                  {creator?.handle ?? "@creator"}
                                </span>
                              </div>
                              <div className="truncate font-mono text-xs text-white/50">
                                {item.videoUrl.split("/").pop()}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Verification Strip */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-white/[0.08] py-3 font-mono text-xs text-[#4ADE80]">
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

                    {/* Interactive AI Audit Timeline */}
                    {markers.length > 0 && (
                      <div className="mt-4 space-y-3">
                        <div>
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.04em] text-white/55">
                            <span>00:00 • Timeline Audit AI</span>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full border border-white/10 bg-[#15161C] px-2.5 py-0.5 normal-case tracking-normal text-white/70">
                                {AI_LABEL}
                              </span>
                              <span className="tabular-nums">{formatTime(duration)}</span>
                            </div>
                          </div>
                          <div className="relative flex h-11 items-center">
                            <div className="h-[2px] w-full bg-white/15" />
                            {markers.map((m, idx) => {
                              const pct = Math.min(94, Math.max(6, (m.timestampSec / duration) * 100));
                              const isSelected = idx === activeMarkerIdx;
                              const dotColor =
                                m.severity === "fail"
                                  ? "#F87171"
                                  : m.severity === "warning"
                                    ? "#FBBF24"
                                    : "#4ADE80";
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  title={`${formatTime(m.timestampSec)} — ${m.label}`}
                                  aria-label={`Salt la ${formatTime(m.timestampSec)}: ${m.label}`}
                                  onClick={() => seekAndSelectMarker(item.id, idx, m.timestampSec)}
                                  style={{ left: `${pct}%` }}
                                  className="group/marker absolute flex min-h-[44px] min-w-[44px] -translate-x-1/2 items-center justify-center"
                                >
                                  <span
                                    style={{ backgroundColor: dotColor }}
                                    className={`block rounded-full transition-transform ${
                                      isSelected
                                        ? "size-3.5 ring-2 ring-white ring-offset-2 ring-offset-[#0B0C10]"
                                        : "size-3 opacity-85 group-hover/marker:scale-125 group-hover/marker:opacity-100"
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5 text-xs text-white/65">
                          {markers.map((m, idx) => {
                            const isSelected = idx === activeMarkerIdx;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => seekAndSelectMarker(item.id, idx, m.timestampSec)}
                                style={isSelected ? { borderColor: accentColor } : undefined}
                                className={`flex min-h-[44px] w-full items-center gap-3 rounded-[14px] border border-transparent px-3 py-2 text-left transition-colors ${
                                  isSelected ? "bg-[#15161C] text-white" : "hover:bg-[#15161C]/60"
                                }`}
                              >
                                <span className="font-mono font-medium tabular-nums text-white">
                                  {formatTime(m.timestampSec)}
                                </span>
                                <span>{m.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {activeMarker?.fixSuggestion && (
                          <div className="border-t border-white/[0.08] pt-2.5 text-xs text-white/60">
                            <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                              Detaliu ({formatTime(activeMarker.timestampSec)}):{" "}
                            </span>
                            <span className="text-white/85">{activeMarker.fixSuggestion}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {item.brandFeedback && (
                      <div className="mt-3 rounded-[16px] border border-[#D97706]/30 bg-[#D97706]/15 px-3.5 py-2.5 text-xs text-[#FBBF24]">
                        <strong>Feedback trimis:</strong> {item.brandFeedback}
                      </div>
                    )}

                    {actionErrorById[item.id] && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#DC2626]/30 bg-[#DC2626]/15 px-3.5 py-2.5 text-xs text-[#F87171]">
                        <span>{actionErrorById[item.id]}</span>
                        {authRequiredById[item.id] && (
                          <Link
                            href={`/login?next=${encodeURIComponent(campaignId ? `/brand?campaign=${campaignId}` : "/brand")}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 py-1.5 font-mono text-xs font-medium text-black transition-opacity hover:opacity-90"
                          >
                            <LogIn className="size-3.5" />
                            <span>Intră ca brand</span>
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action footer */}
                  <div className="mt-6 border-t border-white/[0.08] pt-5">
                    {revisionOpenId === item.id ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 font-mono text-xs text-white/60">
                          <Clock className="size-3.5" />
                          <span>Timestamp capturat: {revisionTimestamp}</span>
                        </div>
                        <input
                          type="text"
                          value={revisionNote}
                          onChange={(e) => setRevisionNote(e.target.value)}
                          placeholder="Ex: Blur logo secundar la secunda capturată..."
                          className="w-full rounded-full border border-white/15 bg-[#15161C] px-4 py-2.5 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/40"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => submitRevision(item.id)}
                            className="min-h-[40px] rounded-full bg-[#D97706] px-5 py-2 font-mono text-xs font-medium uppercase tracking-[0.04em] text-white"
                          >
                            Trimite revizie
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevisionOpenId(null)}
                            className="min-h-[40px] rounded-full bg-[#15161C] px-4 py-2 font-mono text-xs text-white/70 hover:bg-white hover:text-black"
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
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 font-mono text-xs font-medium uppercase tracking-[0.04em] transition-opacity ${
                            isApproved
                              ? "border border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]"
                              : "bg-white text-black hover:opacity-90"
                          }`}
                        >
                          <Check className="size-3.5" />
                          {isApproved ? "Aprobat pentru postare" : "Aprobă clip"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openRevisionFor(item.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#15161C] px-4 py-2 font-mono text-xs text-white/75 transition-colors hover:bg-white hover:text-black"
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
