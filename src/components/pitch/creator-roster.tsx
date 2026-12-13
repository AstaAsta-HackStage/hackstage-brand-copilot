"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import {
  AI_LABEL,
  type BrandStatus,
  type CampaignCreator,
  type CampaignDetail,
  type CampaignStatus,
  type Niche,
} from "@/types/schema";
import { ROUTES, type AccountRole } from "@/lib/routes";
import { getCreatorPairwiseOverlaps, getCreatorPortraitSrc } from "./pitch-fallback-data";

interface CreatorRosterProps {
  campaign: CampaignDetail;
  effectiveStatus: CampaignStatus;
  pitchSlug: string;
  sessionUser?: { role: AccountRole; campaignIds: string[] } | null;
  creators: CampaignCreator[];
  baseCreatorIds: string[];
  selectedIds: string[];
  accentColor: string;
  onCreatorUpdated?: (updated: CampaignCreator) => void;
}

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

function getBrandStatusMeta(status?: BrandStatus): {
  label: string;
  className: string;
} {
  if (status === "approved") {
    return {
      label: "Acceptat",
      className: "border-[#16A34A]/35 bg-[#16A34A]/15 text-[#4ADE80]",
    };
  }
  if (status === "rejected") {
    return {
      label: "Refuzat",
      className: "border-[#EF4444]/35 bg-[#EF4444]/15 text-[#F87171]",
    };
  }
  return {
    label: "De decis",
    className: "border-white/15 bg-black/75 text-white/75",
  };
}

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
  effectiveStatus,
  pitchSlug,
  sessionUser = null,
  creators,
  baseCreatorIds,
  selectedIds,
  accentColor,
  onCreatorUpdated,
}: CreatorRosterProps) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [pendingByCreator, setPendingByCreator] = useState<Record<string, boolean>>({});
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const canMakeBrandDecision = effectiveStatus === "sent_to_brand";
  const loginRedirectUrl = `${ROUTES.login}?next=${encodeURIComponent(ROUTES.pitch(pitchSlug))}`;

  const handleDecision = async (creatorId: string, decision: "approved" | "rejected") => {
    setDecisionError(null);

    if (!sessionUser) {
      router.push(loginRedirectUrl);
      return;
    }

    setPendingByCreator((prev) => ({ ...prev, [creatorId]: true }));
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/creators`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId, decision }),
      });

      if (res.status === 401) {
        router.push(loginRedirectUrl);
        return;
      }

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        setDecisionError(
          errJson?.error || "Nu am putut salva decizia pentru acest creator.",
        );
        return;
      }

      const json = (await res.json()) as { creator?: CampaignCreator };
      if (json.creator) {
        onCreatorUpdated?.(json.creator);
      }
    } catch {
      setDecisionError("Eroare de rețea la salvarea deciziei.");
    } finally {
      setPendingByCreator((prev) => ({ ...prev, [creatorId]: false }));
    }
  };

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
      className="border-b border-white/[0.08] bg-black py-20 text-white print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
          <div>
            <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Echipa propusă
            </h2>
            <p className="mt-2 text-sm text-white/60">
              {canMakeBrandDecision
                ? "Selectează creatorii doriți cu Accept / Refuz și apasă pe orice portret pentru cifre."
                : "Apasă pe orice portret pentru cifre și suprapunerea de public."}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="font-mono text-xs uppercase tracking-[0.04em] tabular-nums text-white/50">
              {selectedIds.length}/{creators.length} activi ……… (03)
            </span>
            <span className="rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-xs text-white/55">
              {AI_LABEL}
            </span>
          </div>
        </div>

        {decisionError && (
          <div
            role="alert"
            className="mb-6 rounded-[20px] border border-[#EF4444]/35 bg-[#EF4444]/15 px-4 py-3 text-xs text-[#FCA5A5]"
          >
            {decisionError}
          </div>
        )}

        {/* 4-column Studio Noir Portrait Gallery */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {creators.map((cc) => {
            const c = cc.creator;
            if (!c) return null;
            const isIncluded = selectedIds.includes(cc.creatorId);
            const isExtension = !baseCreatorIds.includes(cc.creatorId);
            const isExpanded = expandedId === cc.creatorId;
            const isSaving = Boolean(pendingByCreator[cc.creatorId]);
            const isRejected = cc.brandStatus === "rejected";
            const statusMeta = getBrandStatusMeta(cc.brandStatus);
            const portraitSrc = getCreatorPortraitSrc(c.handle, c.avatarUrl, c.niche);

            return (
              <div
                key={cc.id}
                style={
                  isExpanded || (isIncluded && !isRejected)
                    ? { borderColor: accentColor, borderWidth: "1.5px" }
                    : undefined
                }
                className={`group flex flex-col overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0C10] transition-all duration-300 ${
                  isRejected
                    ? "opacity-55"
                    : isIncluded || isExpanded
                      ? "opacity-100"
                      : "opacity-70 hover:opacity-100"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : cc.creatorId)}
                  className="relative aspect-[3/4] w-full overflow-hidden text-left"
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
                        isExpanded ? "scale-105 grayscale-0" : "grayscale contrast-[1.06]"
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#0B0C10] text-4xl font-medium text-white/60">
                      {getInitials(c.fullName)}
                    </div>
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent"
                  />

                  {/* Top status row */}
                  <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 font-mono text-xs uppercase tracking-[0.04em] text-white backdrop-blur-md">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: isIncluded ? accentColor : "#71717A" }}
                        />
                        {isIncluded ? "Inclus" : "Opțional"}
                      </span>
                      {isExtension && (
                        <span className="rounded-full bg-[#15161C]/90 px-2.5 py-0.5 font-mono text-xs uppercase text-white/75">
                          Extensie
                        </span>
                      )}
                    </div>
                    <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#4ADE80] backdrop-blur-md">
                      {c.brandSafetyScore}
                    </span>
                  </div>

                  {/* Bottom Studio Noir caption */}
                  <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
                    <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/55">
                      {NICHE_LABELS[c.niche]}
                    </div>
                    <div className="mt-0.5 text-xl font-medium leading-tight tracking-[-0.02em]">
                      {c.fullName}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-white/55">{c.handle}</div>

                    <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-white/[0.1] pt-3">
                      <div>
                        <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                          Reach nou
                        </div>
                        <div className="font-mono text-sm font-medium tabular-nums text-white">
                          +{Math.round(cc.uniqueReachEst / 1000)}K
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                          {isIncluded ? "Onorariu" : "Estimat"}
                        </div>
                        <div
                          className="font-mono text-sm font-medium tabular-nums"
                          style={{ color: accentColor }}
                        >
                          {cc.allocatedFeeEur.toLocaleString("ro-RO")} €
                        </div>
                      </div>
                    </div>
                  </div>
                </button>

                {/* Brand decision strip for proposed campaign creators */}
                {!isExtension && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-black/70 px-4 py-3 print:hidden">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-xs ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>

                    {canMakeBrandDecision && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleDecision(cc.creatorId, "approved")}
                          aria-pressed={cc.brandStatus === "approved"}
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 py-1.5 font-mono text-xs transition-colors disabled:opacity-50 ${
                            cc.brandStatus === "approved"
                              ? "bg-[#16A34A] font-medium text-white"
                              : "bg-[#15161C] text-white/80 hover:bg-white hover:text-black"
                          }`}
                        >
                          <Check aria-hidden="true" className="size-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleDecision(cc.creatorId, "rejected")}
                          aria-pressed={cc.brandStatus === "rejected"}
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 py-1.5 font-mono text-xs transition-colors disabled:opacity-50 ${
                            cc.brandStatus === "rejected"
                              ? "bg-[#DC2626] font-medium text-white"
                              : "bg-[#15161C] text-white/75 hover:bg-white hover:text-black"
                          }`}
                        >
                          <X aria-hidden="true" className="size-3.5" />
                          <span>Refuz</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Studio Noir Inspector Strip below gallery */}
        {inspected && inspected.creator && (
          <div className="mt-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                  Inspector audiență • {NICHE_LABELS[inspected.creator.niche]}
                </div>
                <h3 className="mt-1 text-2xl font-medium tracking-[-0.03em] text-white">
                  {inspected.creator.fullName}{" "}
                  <span className="font-mono text-sm font-normal text-white/50">
                    ({inspected.creator.handle})
                  </span>
                </h3>
                <p className="mt-1.5 text-sm text-white/65">
                  {inspected.creator.bioSummary ?? inspected.creator.tone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedId(null)}
                aria-label="Închide inspector creator"
                className="flex size-11 items-center justify-center rounded-full bg-[#15161C] text-white/70 transition-colors hover:bg-white hover:text-black"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-3 gap-4 lg:col-span-5">
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                    Engagement
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {(inspected.creator.engagementRate * 100).toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                    Avg Views
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {Math.round(inspected.creator.avgViews / 1000)}K
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                    Followers
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {Math.round(inspected.creator.followers / 1000)}K
                  </div>
                </div>
                <div className="col-span-3 border-t border-white/[0.08] pt-3">
                  <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                    Clustere:{" "}
                  </span>
                  <span className="font-mono text-xs text-white/80">
                    {inspected.creator.audienceClusters
                      .map((cl) => cl.replace(/_/g, " "))
                      .join(" • ")}
                  </span>
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-4 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                  Suprapunere public față de ceilalți creatori selectați
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {inspectedOverlaps.map((entry) => {
                    const pct = Math.round(entry.overlapPct * 100);
                    const isLow = pct <= 12;
                    return (
                      <div
                        key={entry.creatorId}
                        className="flex items-center gap-2 rounded-full bg-[#15161C] px-3.5 py-1.5 font-mono text-xs"
                      >
                        <span className="text-white/70">{entry.handle}</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            isLow ? "text-[#4ADE80]" : "text-[#FBBF24]"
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
