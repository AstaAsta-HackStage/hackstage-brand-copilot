"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import type { CampaignCreator, CampaignDetail, Niche } from "@/types/schema";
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
              Apasă pe orice nume pentru cifrele reale de engagement și cât public împarte cu restul echipei.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#52525B]">
            {selectedIds.length} din {creators.length} activi acum
          </span>
        </div>

        {/* Architectural hairline roster table/rows — zero rounded SaaS badge spam */}
        <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7] bg-white">
          {creators.map((cc) => {
            const c = cc.creator;
            if (!c) return null;
            const isIncluded = selectedIds.includes(cc.creatorId);
            const isExtension = !baseCreatorIds.includes(cc.creatorId);
            const isExpanded = expandedId === cc.creatorId;
            const pairwise = isExpanded
              ? getCreatorPairwiseOverlaps(
                  cc.creatorId,
                  selectedIds.length > 0 ? selectedIds : baseCreatorIds,
                  campaign,
                )
              : [];

            return (
              <div
                key={cc.id}
                style={isIncluded ? { borderLeftColor: accentColor, borderLeftWidth: "3px" } : undefined}
                className={`transition-opacity ${isIncluded ? "opacity-100" : "opacity-55"}`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : cc.creatorId)}
                  className="group grid w-full items-center gap-4 px-4 py-5 text-left transition-colors hover:bg-[#F8F7F4]/60 sm:px-6 lg:grid-cols-12"
                >
                  <div className="flex items-center gap-4 lg:col-span-4">
                    {getCreatorPortraitSrc(c.handle, c.avatarUrl) && !brokenAvatars[cc.creatorId] ? (
                      <div className="relative size-11 shrink-0 overflow-hidden rounded-[2px] border border-[#E4E4E7] bg-[#070B14]">
                        <Image
                          src={getCreatorPortraitSrc(c.handle, c.avatarUrl)!}
                          alt={c.fullName}
                          width={44}
                          height={44}
                          unoptimized
                          onError={() =>
                            setBrokenAvatars((prev) => ({ ...prev, [cc.creatorId]: true }))
                          }
                          className="h-full w-full object-cover grayscale transition-all duration-300 group-hover:scale-105 group-hover:grayscale-0"
                        />
                      </div>
                    ) : (
                      <div
                        className="flex size-11 shrink-0 items-center justify-center rounded-[2px] font-mono text-xs font-semibold text-white"
                        style={{ backgroundColor: isIncluded ? "#070B14" : "#9CA3AF" }}
                      >
                        {getInitials(c.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-xl font-medium leading-tight text-[#09090B]">
                          {c.fullName}
                        </span>
                        {isExtension && (
                          <span className="rounded-[2px] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#52525B]">
                            Extensie buget
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-[#71717A]">
                        {c.handle} · {NICHE_LABELS[c.niche]}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-[#52525B] lg:col-span-4">
                    {c.bioSummary ?? c.tone}
                  </p>

                  <div className="grid grid-cols-4 items-center gap-3 border-t border-[#E4E4E7] pt-3 lg:col-span-4 lg:border-t-0 lg:pt-0">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#71717A]">Reach nou</div>
                      <div className="font-mono text-sm font-medium tabular-nums">
                        +{Math.round(cc.uniqueReachEst / 1000)}K
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#71717A]">Safety</div>
                      <div className="font-mono text-sm font-medium tabular-nums text-[#16A34A]">
                        {c.brandSafetyScore}/100
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[10px] uppercase text-[#71717A]">
                        {isIncluded ? "Onorariu" : "Opțional"}
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums">
                        {cc.allocatedFeeEur.toLocaleString("ro-RO")} €
                      </div>
                    </div>
                    <div className="flex justify-end print:hidden">
                      <ChevronDown
                        className={`size-4 text-[#71717A] transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[#E4E4E7] bg-[#F8F7F4]/60 px-4 py-4 sm:px-6">
                    <div className="grid gap-6 lg:grid-cols-12">
                      <div className="grid grid-cols-3 gap-4 lg:col-span-5">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                            Engagement
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                            {(c.engagementRate * 100).toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                            Avg Views
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                            {Math.round(c.avgViews / 1000)}K
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                            Followers
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                            {Math.round(c.followers / 1000)}K
                          </div>
                        </div>
                        <div className="col-span-3 border-t border-[#E4E4E7] pt-2.5">
                          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                            Clustere audiență:{" "}
                          </span>
                          <span className="font-mono text-xs text-[#09090B]">
                            {c.audienceClusters.map((cl) => cl.replace(/_/g, " ")).join(" · ")}
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-[#E4E4E7] pt-3 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                          Suprapunere public față de ceilalți creatori selectați
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3">
                          {pairwise.map((entry) => {
                            const pct = Math.round(entry.overlapPct * 100);
                            const isLow = pct <= 12;
                            return (
                              <div
                                key={entry.creatorId}
                                className="flex items-center gap-2 rounded-[2px] border border-[#E4E4E7] bg-white px-2.5 py-1 font-mono text-xs"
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
            );
          })}
        </div>
      </div>
    </section>
  );
}
