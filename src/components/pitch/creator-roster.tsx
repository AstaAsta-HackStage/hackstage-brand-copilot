"use client";

import { useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type CampaignDetail, type Niche } from "@/types/schema";
import { getCreatorPairwiseOverlaps, getCreatorPortraitSrc } from "./pitch-fallback-data";

interface CreatorRosterProps {
  campaign: CampaignDetail;
  creators: CampaignCreator[];
  baseCreatorIds: string[];
  selectedIds: string[];
  accentColor: string;
}

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function CreatorRoster({
  campaign,
  creators,
  baseCreatorIds,
  selectedIds,
  accentColor,
}: CreatorRosterProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  const inspected = expandedId
    ? creators.find((cc) => cc.creatorId === expandedId && cc.creator)
    : undefined;
  const inspectedOverlaps =
    inspected && inspected.creator
      ? getCreatorPairwiseOverlaps(
          inspected.creatorId,
          selectedIds.length > 0 ? selectedIds : baseCreatorIds,
          campaign,
        )
      : [];

  return (
    <section
      id="creator-roster"
      data-reveal
      className="border-b border-[#E4E4E7] bg-[#F8F7F4] py-14 text-[#09090B] print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Creatorii propuși pentru campanie
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Apasă pe orice portret pentru cifrele reale de engagement și cât public împarte cu restul echipei.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="font-mono text-xs tabular-nums text-[#52525B]">
              {selectedIds.length} din {creators.length} activi acum
            </span>
            <span className="font-mono text-[10px] text-[#71717A]">{AI_LABEL}</span>
          </div>
        </div>

        {/* 4-column 3:4 Editorial Portrait Gallery */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {creators.map((cc) => {
            const c = cc.creator;
            if (!c) return null;
            const isIncluded = selectedIds.includes(cc.creatorId);
            const isExtension = !baseCreatorIds.includes(cc.creatorId);
            const isExpanded = expandedId === cc.creatorId;
            const portraitSrc = getCreatorPortraitSrc(c.handle, c.avatarUrl, c.niche);

            return (
              <button
                key={cc.id}
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? null : cc.creatorId)}
                style={
                  isExpanded || isIncluded
                    ? { borderColor: accentColor, borderWidth: "2px" }
                    : undefined
                }
                className={`group relative block aspect-[3/4] w-full overflow-hidden rounded-[2px] border border-[#E4E4E7] bg-[#070B14] text-left transition-all duration-300 ${
                  isIncluded || isExpanded ? "opacity-100" : "opacity-70 hover:opacity-100"
                }`}
              >
                {!brokenAvatars[cc.creatorId] ? (
                  <Image
                    src={portraitSrc}
                    alt={`${c.fullName} — portret editorial ${NICHE_LABELS[c.niche]}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    onError={() =>
                      setBrokenAvatars((prev) => ({ ...prev, [cc.creatorId]: true }))
                    }
                    className={`object-cover object-top transition-all duration-500 group-hover:scale-105 group-hover:grayscale-0 ${
                      isExpanded
                        ? "scale-105 grayscale-0"
                        : "grayscale contrast-[1.06]"
                    }`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#070B14] font-serif text-4xl font-medium text-[#C6A87D]">
                    {getInitials(c.fullName)}
                  </div>
                )}

                {/* Subtle top vignette + editorial scrim for crisp captions */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070B14]/70 via-transparent to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/75 to-transparent"
                />

                {/* Top status row */}
                <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#F4EFE6]/20 bg-[#070B14]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#F4EFE6] backdrop-blur-xs">
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: isIncluded ? accentColor : "#9BA3B4" }}
                      />
                      {isIncluded ? "Inclus" : "Opțional"}
                    </span>
                    {isExtension && (
                      <span className="rounded-[2px] border border-[#C6A87D]/45 bg-[#070B14]/80 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#C6A87D]">
                        Extensie
                      </span>
                    )}
                  </div>
                  <span className="rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/80 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#86EFAC] backdrop-blur-xs">
                    Safety {c.brandSafetyScore}
                  </span>
                </div>

                {/* Bottom obsidian editorial caption */}
                <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-[#F4EFE6]">
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C6A87D]">
                    {NICHE_LABELS[c.niche]}
                  </div>
                  <div className="mt-0.5 font-serif text-2xl font-medium leading-tight">
                    {c.fullName}
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-[#9BA3B4]">{c.handle}</div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#F4EFE6]/15 pt-2.5">
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-[#9BA3B4]">
                        Reach nou
                      </div>
                      <div className="font-mono text-sm font-medium tabular-nums text-[#F4EFE6]">
                        +{Math.round(cc.uniqueReachEst / 1000)}K
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-[#9BA3B4]">
                        {isIncluded ? "Onorariu" : "Estimat"}
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[#D4A36A]">
                        {cc.allocatedFeeEur.toLocaleString("ro-RO")} €
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Clean Architectural Inspector Strip below gallery */}
        {inspected && inspected.creator && (
          <div className="mt-6 border border-[#E4E4E7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Inspector audiență · {NICHE_LABELS[inspected.creator.niche]}
                </div>
                <h3 className="mt-1 font-serif text-2xl font-medium text-[#09090B]">
                  {inspected.creator.fullName}{" "}
                  <span className="font-mono text-sm font-normal text-[#71717A]">
                    ({inspected.creator.handle})
                  </span>
                </h3>
                <p className="mt-1 text-sm text-[#52525B]">
                  {inspected.creator.bioSummary ?? inspected.creator.tone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedId(null)}
                aria-label="Închide inspector creator"
                className="rounded-[2px] border border-[#E4E4E7] p-1.5 text-[#71717A] hover:bg-[#F8F7F4] hover:text-[#09090B]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-3 gap-4 lg:col-span-5">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                    Engagement
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                    {(inspected.creator.engagementRate * 100).toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                    Avg Views
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                    {Math.round(inspected.creator.avgViews / 1000)}K
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                    Followers
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                    {Math.round(inspected.creator.followers / 1000)}K
                  </div>
                </div>
                <div className="col-span-3 border-t border-[#E4E4E7] pt-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                    Clustere audiență:{" "}
                  </span>
                  <span className="font-mono text-xs text-[#09090B]">
                    {inspected.creator.audienceClusters
                      .map((cl) => cl.replace(/_/g, " "))
                      .join(" · ")}
                  </span>
                </div>
              </div>

              <div className="border-t border-[#E4E4E7] pt-3 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Suprapunere public față de ceilalți creatori selectați
                </div>
                <div className="mt-2.5 flex flex-wrap gap-3">
                  {inspectedOverlaps.map((entry) => {
                    const pct = Math.round(entry.overlapPct * 100);
                    const isLow = pct <= 12;
                    return (
                      <div
                        key={entry.creatorId}
                        className="flex items-center gap-2 rounded-[2px] border border-[#E4E4E7] bg-[#F8F7F4] px-3 py-1.5 font-mono text-xs"
                      >
                        <span className="text-[#52525B]">{entry.handle}</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            isLow ? "text-[#16A34A]" : "text-[#D97706]"
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
