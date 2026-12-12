"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  FolderKanban,
  Globe,
  QrCode,
  Sparkles,
} from "lucide-react";
import type { Campaign, CampaignDetail, CampaignStatus } from "@/types/schema";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import { useCampaignRealtime } from "@/lib/realtime";
import {
  formatCampaignStatusRo,
  getCreatorPortraitSrc,
  getFallbackCampaignsByAgency,
  readAgencyCookieClient,
  resolveAgencyClient,
  simulateBudgetMix,
} from "@/components/pitch/pitch-fallback-data";
import { AgencyWordmark } from "@/components/pitch/agency-wordmark";
import { DeliveryRoom } from "./delivery-room";

const PIPELINE_STEPS: { key: CampaignStatus; label: string }[] = [
  { key: "draft", label: "Brief" },
  { key: "sent_to_brand", label: "Propunere" },
  { key: "approved_by_brand", label: "Aprobată" },
  { key: "sent_to_creators", label: "Producție" },
  { key: "completed", label: "Livrat" },
];

function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

function getCampaignBackdropSrc(campaign: CampaignDetail): string | null {
  const key = `${campaign.pitchSlug ?? ""} ${campaign.brandName}`.toLowerCase();
  if (key.includes("lumina")) return "/assets/lumina-hero.jpg";
  if (key.includes("voltz")) return "/assets/voltz-hero.jpg";
  return null;
}

function campaignClientPriority(c: Campaign): number {
  let score = 0;
  if (c.status !== "draft") score += 100;
  if (c.budgetEur > 0) score += 50;
  if (c.status === "sent_to_creators" || c.status === "completed") score += 20;
  if (c.status === "approved_by_brand") score += 10;
  return score;
}

async function fetchAgencyCampaigns(agencyId: string): Promise<Campaign[] | null> {
  try {
    const res = await fetch(`/api/campaigns?agencyId=${encodeURIComponent(agencyId)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { campaigns?: Campaign[] };
    return Array.isArray(json.campaigns) ? json.campaigns : null;
  } catch {
    return null;
  }
}

async function fetchAgencyCampaignDetail(
  idOrSlug: string,
  agencyId: string,
): Promise<CampaignDetail | null> {
  try {
    const res = await fetch(`/api/campaigns/${encodeURIComponent(idOrSlug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { campaign?: CampaignDetail };
    if (json.campaign && json.campaign.agencyId === agencyId) {
      return json.campaign;
    }
    return null;
  } catch {
    return null;
  }
}

export function BrandPortalClient({
  initialAgencySlug,
}: {
  initialAgencySlug?: string;
} = {}) {
  const params = useSearchParams();
  const campaignParam = params.get(QUERY_KEYS.campaign);
  const agencyParam = params.get(QUERY_KEYS.agency);

  const agency = resolveAgencyClient(
    agencyParam ?? initialAgencySlug ?? readAgencyCookieClient(),
  );
  const accentColor = agency.primaryColor || "#2563EB";

  const [campaignsByAgency, setCampaignsByAgency] = useState<Record<string, Campaign[]>>({});
  const [detailById, setDetailById] = useState<Record<string, CampaignDetail>>({});
  const [selectedId, setSelectedId] = useState<string | null>(campaignParam);
  const [expandedCreatorId, setExpandedCreatorId] = useState<string | null>(null);

  const fallbackForAgency = getFallbackCampaignsByAgency(agency.id);
  const rawList = campaignsByAgency[agency.id] ?? fallbackForAgency;
  const clientReadyList = rawList.filter(
    (c) => !(c.status === "draft" && c.budgetEur <= 0),
  );
  const baseList = clientReadyList.length > 0 ? clientReadyList : rawList;
  const campaignList = [...baseList].sort(
    (a, b) => campaignClientPriority(b) - campaignClientPriority(a),
  );
  const selectedSummary =
    campaignList.find((c) => c.id === selectedId || c.pitchSlug === selectedId) ??
    campaignList[0] ??
    null;
  const targetCampaignId = selectedSummary?.id ?? null;
  const fallbackDetail = targetCampaignId
    ? (fallbackForAgency.find((c) => c.id === targetCampaignId) ?? null)
    : null;
  const activeDetail = targetCampaignId
    ? (detailById[targetCampaignId] ?? fallbackDetail)
    : null;

  useEffect(() => {
    let active = true;
    void fetchAgencyCampaigns(agency.id).then((list) => {
      if (active && list) {
        setCampaignsByAgency((prev) => ({
          ...prev,
          [agency.id]: list,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [agency.id]);

  useEffect(() => {
    if (!targetCampaignId) return;
    let active = true;
    void fetchAgencyCampaignDetail(targetCampaignId, agency.id).then((detail) => {
      if (active && detail) {
        setDetailById((prev) => ({
          ...prev,
          [detail.id]: detail,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [targetCampaignId, agency.id]);

  const { live } = useCampaignRealtime(activeDetail?.id ?? null, (change) => {
    if (!activeDetail) return;
    if (change.type === "campaign" && change.event !== "DELETE") {
      setDetailById((prev) => {
        const current = prev[activeDetail.id] ?? activeDetail;
        return { ...prev, [activeDetail.id]: { ...current, ...change.data } };
      });
      void fetchAgencyCampaigns(agency.id).then((list) => {
        if (list) {
          setCampaignsByAgency((prev) => ({ ...prev, [agency.id]: list }));
        }
      });
      return;
    }
    if (change.type === "deliverable") {
      void fetchAgencyCampaignDetail(activeDetail.id, agency.id).then((detail) => {
        if (detail) {
          setDetailById((prev) => ({ ...prev, [detail.id]: detail }));
        }
      });
    }
  });

  const slug = activeDetail ? (activeDetail.pitchSlug ?? activeDetail.id) : null;
  const simulation = activeDetail ? simulateBudgetMix(activeDetail, activeDetail.budgetEur) : null;
  const activeStepIdx = activeDetail
    ? Math.max(
        0,
        PIPELINE_STEPS.findIndex((s) => s.key === activeDetail.status),
      )
    : 0;
  const backdropSrc = activeDetail ? getCampaignBackdropSrc(activeDetail) : null;

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-black text-white">
      {/* Studio Noir Client Command Header & Bento */}
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-black pt-10 pb-12 sm:pt-14 sm:pb-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 78% 18%, ${accentColor}1F, transparent 55%)`,
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.04em] text-white/55">
                <AgencyWordmark slug={agency.slug} name={agency.name} className="h-6 w-auto" />
                <span>•</span>
                <span>Portal Client</span>
                {activeDetail && (
                  <>
                    <span>•</span>
                    <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-3 py-0.5 text-xs text-[#4ADE80]">
                      {formatCampaignStatusRo(activeDetail.status)}
                    </span>
                  </>
                )}
                {live && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#4ADE80]">
                    <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                    Live
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-[clamp(32px,4.2vw,56px)] font-medium leading-[0.95] tracking-[-0.04em]">
                {activeDetail ? (
                  <>
                    {activeDetail.brandName}{" "}
                    <span className="text-white/35">Delivery Room</span>
                  </>
                ) : (
                  <>
                    {agency.name}{" "}
                    <span className="text-white/35">Portal Client</span>
                  </>
                )}
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/65">
                {activeDetail
                  ? "Urmărești statusul campaniei, creatorii din mix și aprobi exclusiv clipurile verificate ANPC."
                  : `Nu există încă o campanie activă pentru ${agency.name}. Încarcă un brief în Workspace Agenție sau deschide vitrina publică.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/brand/showcase"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#15161C] px-4 py-2 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
              >
                <Globe className="size-3.5" style={{ color: accentColor }} />
                Vitrină Publică
              </Link>

              {slug && activeDetail ? (
                <Link
                  href={`${ROUTES.pitch(slug)}?budget=${activeDetail.budgetEur}`}
                  className="group inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-medium text-black transition-opacity hover:opacity-90"
                >
                  <QrCode className="size-4" />
                  <span>Deschide Pitch + QR</span>
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
                </Link>
              ) : (
                <Link
                  href={ROUTES.agency}
                  className="group inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-medium text-black transition-opacity hover:opacity-90"
                >
                  <FolderKanban className="size-4" />
                  <span>Workspace Agenție</span>
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
                </Link>
              )}
            </div>
          </div>

          {/* Fluid Pill Campaign Switcher */}
          {activeDetail && campaignList.length > 0 && (
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-xs uppercase tracking-[0.06em] text-white/50">
                Campanii {agency.name}:
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/[0.08] bg-[#0B0C10] p-1">
                {campaignList.map((c) => {
                  const isActive = c.id === activeDetail.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setExpandedCreatorId(null);
                      }}
                      className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 font-mono text-xs transition-colors ${
                        isActive
                          ? "bg-white font-medium text-black"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: isActive ? accentColor : "rgba(255,255,255,0.4)" }}
                      />
                      <span>{c.brandName}</span>
                      <span className={isActive ? "text-black/60 tabular-nums" : "text-white/45 tabular-nums"}>
                        {Math.round(c.budgetEur / 1000)}K €
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Campaign Command Bento (renders even when 0 clips are uploaded) */}
          {activeDetail && simulation && (
            <div className="mt-8 grid gap-5 lg:grid-cols-12">
              {/* Left: Studio Product Key Visual + Brief Summary */}
              <div className="relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-7 lg:col-span-5">
                {backdropSrc ? (
                  <Image
                    src={backdropSrc}
                    alt={`${activeDetail.brandName} key visual`}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover object-center opacity-45"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle at 50% 25%, ${accentColor}30, #0B0C10 72%)`,
                    }}
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/30"
                />

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.04em]">
                  <span className="rounded-full border border-white/15 bg-black/70 px-3 py-1 text-white/80 backdrop-blur-md">
                    {activeDetail.brief?.industry || "Campanie Brand"}
                  </span>
                  {activeDetail.brief?.deadline && (
                    <span className="rounded-full border border-white/10 bg-black/70 px-3 py-1 tabular-nums text-white/60 backdrop-blur-md">
                      Termen: {activeDetail.brief.deadline}
                    </span>
                  )}
                </div>

                <div className="relative z-10 mt-14">
                  <div className="font-mono text-xs uppercase tracking-[0.06em] text-white/55">
                    Obiectiv brief aprobat
                  </div>
                  <p className="mt-2 line-clamp-3 text-base font-medium leading-snug tracking-[-0.01em] text-white sm:text-lg">
                    {activeDetail.brief?.objective ||
                      `Campanie de conținut verificată ANPC pentru ${activeDetail.brandName}.`}
                  </p>
                  {slug && (
                    <div className="mt-5">
                      <Link
                        href={`${ROUTES.pitch(slug)}?budget=${activeDetail.budgetEur}`}
                        className="group inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-4 py-2 font-mono text-xs font-medium text-black transition-opacity hover:opacity-90"
                      >
                        <Sparkles className="size-3.5" style={{ color: accentColor }} />
                        <span>Deschide Pitch 3D + QR</span>
                        <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Live Pipeline + KPI Strip + Expandable Creator Lineup */}
              <div className="flex flex-col gap-5 lg:col-span-7">
                {/* 5-Step Pipeline Card */}
                <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/55">
                      Status flux campanie ……… Live
                    </span>
                    <span className="font-mono text-xs text-[#4ADE80]">
                      Etapa {activeStepIdx + 1}/{PIPELINE_STEPS.length} •{" "}
                      {formatCampaignStatusRo(activeDetail.status)}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-5 gap-2">
                    {PIPELINE_STEPS.map((step, idx) => {
                      const isDone = idx < activeStepIdx;
                      const isCurrent = idx === activeStepIdx;
                      return (
                        <div key={step.key} className="flex flex-col gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                                isDone
                                  ? "border border-[#16A34A]/40 bg-[#16A34A]/20 text-[#4ADE80]"
                                  : isCurrent
                                    ? "text-white ring-2 ring-white/25"
                                    : "border border-white/10 bg-[#15161C] text-white/40"
                              }`}
                              style={isCurrent ? { backgroundColor: accentColor } : undefined}
                            >
                              {isDone ? <Check className="size-3" /> : idx + 1}
                            </span>
                            {idx < PIPELINE_STEPS.length - 1 && (
                              <div
                                className={`h-[2px] flex-1 rounded-full ${
                                  isDone ? "bg-[#4ADE80]/50" : "bg-white/10"
                                }`}
                              />
                            )}
                          </div>
                          <span
                            className={`truncate font-mono text-xs ${
                              isCurrent
                                ? "font-medium text-white"
                                : isDone
                                  ? "text-white/75"
                                  : "text-white/40"
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3-Column KPI Strip */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-[24px] border border-white/[0.07] bg-[#0B0C10] p-5">
                    <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                      Buget campanie
                    </div>
                    <div className="mt-1.5 text-2xl font-medium tabular-nums tracking-[-0.03em] text-white">
                      {activeDetail.budgetEur.toLocaleString("ro-RO")} €
                    </div>
                  </div>
                  <div className="rounded-[24px] border border-white/[0.07] bg-[#0B0C10] p-5">
                    <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                      Reach unic estimat
                    </div>
                    <div className="mt-1.5 text-2xl font-medium tabular-nums tracking-[-0.03em] text-white">
                      {formatCompactCount(simulation.optimizedUniqueReach)}
                    </div>
                  </div>
                  <div className="rounded-[24px] border border-white/[0.07] bg-[#0B0C10] p-5">
                    <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                      Overlap redus
                    </div>
                    <div
                      className="mt-1.5 text-2xl font-medium tabular-nums tracking-[-0.03em]"
                      style={{ color: accentColor }}
                    >
                      {Math.round(simulation.naiveOverlapPct * 100)}% →{" "}
                      {Math.round(simulation.optimizedOverlapPct * 100)}%
                    </div>
                  </div>
                </div>

                {/* Expandable Campaign Creators Lineup (Strictly zero internal fees) */}
                <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/55">
                      Creatori în campanie ({activeDetail.creators.length})
                    </span>
                    <span className="font-mono text-xs text-white/45">
                      Apasă pe card pentru detalii
                    </span>
                  </div>

                  {activeDetail.creators.length === 0 ? (
                    <p className="mt-3 text-xs text-white/55">
                      Creatorii selectați pentru această campanie vor apărea aici automat.
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {activeDetail.creators.map((cc) => {
                        const creator = cc.creator;
                        const handle = creator?.handle ?? "@creator";
                        const portraitSrc = getCreatorPortraitSrc(
                          handle,
                          creator?.avatarUrl,
                          creator?.niche,
                        );
                        const isExpanded = expandedCreatorId === cc.creatorId;
                        return (
                          <button
                            key={cc.creatorId}
                            type="button"
                            onClick={() =>
                              setExpandedCreatorId(isExpanded ? null : cc.creatorId)
                            }
                            aria-expanded={isExpanded}
                            className="flex min-h-[60px] flex-col rounded-[20px] border border-white/[0.08] bg-[#15161C]/75 p-3.5 text-left transition-colors hover:border-white/25 hover:bg-[#15161C]"
                          >
                            <div className="flex w-full items-center justify-between gap-2.5">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-white/15 bg-black">
                                  <Image
                                    src={portraitSrc}
                                    alt={creator?.fullName ?? handle}
                                    fill
                                    sizes="40px"
                                    className="object-cover object-top"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-medium text-white">
                                    {creator?.fullName ?? handle}
                                  </div>
                                  <div className="truncate font-mono text-xs text-white/55">
                                    {handle}
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#4ADE80]">
                                  {creator?.brandSafetyScore ?? 95}/100
                                </span>
                                <ChevronDown
                                  className={`size-3.5 text-white/50 transition-transform ${
                                    isExpanded ? "rotate-180 text-white" : ""
                                  }`}
                                />
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 w-full space-y-1.5 border-t border-white/[0.08] pt-2.5 text-xs text-white/70">
                                {creator?.tone && (
                                  <p className="line-clamp-2 text-xs leading-relaxed text-white/65">
                                    Ton: {creator.tone}
                                  </p>
                                )}
                                <div className="flex items-center justify-between font-mono text-xs text-white/55">
                                  <span>
                                    Reach unic:{" "}
                                    <strong className="text-white">
                                      {formatCompactCount(cc.uniqueReachEst || creator?.followers || 0)}
                                    </strong>
                                  </span>
                                  <span>{cc.concepts.length} concepte video</span>
                                </div>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {activeDetail ? (
        <DeliveryRoom
          key={`${activeDetail.id}-${activeDetail.deliverables.length}-${activeDetail.deliverables.map((d) => d.status).join(",")}`}
          deliverables={activeDetail.deliverables}
          creators={activeDetail.creators}
          campaignSlug={activeDetail.pitchSlug}
          brandName={activeDetail.brandName}
          accentColor={accentColor}
        />
      ) : (
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
          <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-10 text-center">
            <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
              {agency.name} • Delivery Room gol
            </div>
            <h2 className="mt-3 text-2xl font-medium tracking-[-0.03em] text-white sm:text-3xl">
              Nicio campanie activă pentru {agency.name}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-white/60">
              Când agenția trimite o propunere sau un livrabil aprobat ANPC, clipurile și link-ul Pitch + QR apar aici în timp real.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={ROUTES.agency}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
              >
                <span>Deschide Workspace Agenție</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
              </Link>
              <Link
                href="/brand/showcase"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
              >
                <Globe className="size-3.5" style={{ color: accentColor }} />
                Vezi portofoliul {agency.name}
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
