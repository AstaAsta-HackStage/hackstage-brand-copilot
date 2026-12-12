"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowLeft, CheckCircle2, Film, Layers, Printer, Sparkles, Volume2, VolumeX } from "lucide-react";
import type { CampaignDetail, CampaignStatus } from "@/types/schema";
import { ROUTES } from "@/lib/routes";
import {
  getAllFallbackCampaigns,
  getExtendedCampaignCreators,
  readAgencyCookieClient,
  resolveAgencyClient,
  resolveCampaignClient,
  simulateBudgetMix,
} from "./pitch-fallback-data";
import { PitchHero, playSoftClickTone } from "./pitch-hero";
import { EditorialMarquee } from "./editorial-marquee";
import { BudgetSimulator } from "./budget-simulator";
import { CreatorRoster } from "./creator-roster";
import { BrandSafetyProof } from "./brand-safety-proof";
import { ConceptsStudio } from "./concepts-studio";
import { PitchQrFooter } from "./pitch-qr-footer";
import { DeliveryRoom } from "../brand/delivery-room";
import { useCampaignRealtime } from "@/lib/realtime";

interface PitchClientProps {
  slug: string;
  isClientQrView: boolean;
  agencySlug?: string;
}

const TABS = ["proposal", "deliverables"] as const;

const PITCH_CHAPTERS = [
  { id: "pitch-hero", label: "01 Hero" },
  { id: "budget-simulator", label: "02 Buget" },
  { id: "creator-roster", label: "03 Creatori" },
  { id: "brand-safety", label: "04 Safety" },
  { id: "concepts-studio", label: "05 Concepte" },
  { id: "pitch-approval", label: "06 Aprobare" },
] as const;

export function PitchClient({ slug, isClientQrView, agencySlug }: PitchClientProps) {
  const [campaign, setCampaign] = useState<CampaignDetail>(() => resolveCampaignClient(slug));
  const [statusOverride, setStatusOverride] = useState<CampaignStatus | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeChapter, setActiveChapter] = useState<string>("pitch-hero");

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const proposalRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS).withDefault("proposal"),
  );

  const [budget, setBudget] = useQueryState(
    "budget",
    parseAsInteger.withDefault(campaign.budgetEur || 15000),
  );

  const fetchLiveCampaign = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns/${encodeURIComponent(slug)}?slug=${encodeURIComponent(slug)}`);
      if (!res.ok) return;
      const json = (await res.json()) as { campaign?: CampaignDetail };
      if (json.campaign) {
        setCampaign(json.campaign);
      }
    } catch {
      // Silently retain typed fallback until /api/campaigns/[id] is wired
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (active) await fetchLiveCampaign();
    };
    init();
    return () => {
      active = false;
    };
  }, [fetchLiveCampaign]);

  const { live } = useCampaignRealtime(campaign.id, (change) => {
    if (change.type === "campaign" && change.event !== "DELETE") {
      setStatusOverride(change.data.status);
      void fetchLiveCampaign();
      return;
    }
    if (change.type === "deliverable") {
      void fetchLiveCampaign();
    }
  });

  useEffect(() => {
    const updateProgress = () => {
      if (isClientQrView && scrollContainerRef.current) {
        const el = scrollContainerRef.current;
        const max = Math.max(1, el.scrollHeight - el.clientHeight);
        setScrollPct(Math.min(100, Math.round((el.scrollTop / max) * 100)));
      } else {
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - window.innerHeight);
        setScrollPct(Math.min(100, Math.round((window.scrollY / max) * 100)));
      }
    };
    const target: Window | HTMLDivElement =
      isClientQrView && scrollContainerRef.current ? scrollContainerRef.current : window;
    target.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
    return () => target.removeEventListener("scroll", updateProgress);
  }, [isClientQrView, tab]);

  useEffect(() => {
    if (tab !== "proposal") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            setActiveChapter(entry.target.id);
          }
        }
      },
      {
        root: isClientQrView ? scrollContainerRef.current : null,
        rootMargin: "-25% 0px -55% 0px",
        threshold: 0.05,
      },
    );
    for (const ch of PITCH_CHAPTERS) {
      const node = document.getElementById(ch.id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [tab, isClientQrView, campaign.id]);

  useGSAP(
    () => {
      if (tab !== "proposal" || !motionEnabled) return;
      gsap.registerPlugin(ScrollTrigger);
      const targets = gsap.utils.toArray<HTMLElement>("[data-reveal]", proposalRef.current);
      for (const el of targets) {
        gsap.from(el, {
          y: 18,
          opacity: 0,
          duration: 0.65,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            scroller: isClientQrView && scrollContainerRef.current ? scrollContainerRef.current : undefined,
            start: "top 86%",
            once: true,
          },
        });
      }
    },
    { scope: proposalRef, dependencies: [tab, campaign.id, isClientQrView, motionEnabled], revertOnUpdate: true },
  );

  const agency = resolveAgencyClient(
    agencySlug ?? readAgencyCookieClient() ?? campaign.agencyId,
  );
  const accentColor = agency.primaryColor || "#2563EB";
  const effectiveStatus = statusOverride ?? campaign.status;
  const simulation = simulateBudgetMix(campaign, budget);
  const extendedCreators = getExtendedCampaignCreators(campaign);
  const baseCreatorIds = campaign.creators.map((c) => c.creatorId);
  const demoCampaigns = getAllFallbackCampaigns();

  const visibleDeliverablesCount = campaign.deliverables.filter((d) =>
    ["agency_approved", "brand_approved", "revision_requested"].includes(d.status),
  ).length;

  return (
    <div
      ref={scrollContainerRef}
      className={
        isClientQrView
          ? "fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-[#070B14]"
          : "min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#070B14]"
      }
    >
      {/* Single Unified Obsidian Header (replaces double-stacked hero bar) */}
      <div className="sticky top-0 z-40 border-b border-[#F4EFE6]/15 bg-[#070B14]/95 px-4 py-2.5 text-[#F4EFE6] backdrop-blur sm:px-8 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 lg:flex-nowrap">
          <div className="flex flex-wrap items-center gap-3">
            {!isClientQrView && (
              <Link
                href={ROUTES.brand}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#F4EFE6]/20 px-2.5 py-1 font-mono text-[11px] text-[#9BA3B4] hover:text-[#F4EFE6]"
              >
                <ArrowLeft className="size-3" />
                Portal
              </Link>
            )}
            <div className="flex items-center gap-2">
              <span
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <span className="font-mono text-xs tracking-wide text-[#F4EFE6]">
                {agency.name} × <strong>{campaign.brandName}</strong>
              </span>
              {live && (
                <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#86EFAC]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#16A34A]" />
                  Live
                </span>
              )}
            </div>
            {!isClientQrView && (
              <div className="hidden items-center gap-1 md:flex">
                {demoCampaigns.map((c) => {
                  const targetSlug = c.pitchSlug ?? c.id;
                  const active = targetSlug === slug || c.id === campaign.id;
                  return (
                    <Link
                      key={c.id}
                      href={ROUTES.pitch(targetSlug)}
                      className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] transition-colors ${
                        active
                          ? "border border-[#C6A87D]/50 text-[#C6A87D]"
                          : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                      }`}
                    >
                      {c.brandName.split(" ")[0]}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
            <button
              type="button"
              onClick={() => setMotionEnabled((prev) => !prev)}
              aria-pressed={motionEnabled}
              aria-label="Toggle cinematic motion"
              className="hidden items-center gap-1 rounded-[2px] border border-[#F4EFE6]/15 px-2 py-1 font-mono text-[10px] hover:bg-[#F4EFE6]/10 sm:inline-flex"
            >
              <Sparkles className={`size-3 ${motionEnabled ? "text-[#C6A87D]" : "text-[#9BA3B4]"}`} />
              <span className={motionEnabled ? "text-[#C6A87D]" : "text-[#9BA3B4]"}>MOTION</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playSoftClickTone();
              }}
              aria-label="Toggle UI sound"
              className="hidden items-center gap-1 rounded-[2px] border border-[#F4EFE6]/15 px-2 py-1 font-mono text-[10px] text-[#9BA3B4] hover:text-[#F4EFE6] sm:inline-flex"
            >
              {soundEnabled ? <Volume2 className="size-3 text-[#C6A87D]" /> : <VolumeX className="size-3" />}
              <span>SOUND</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Export PDF propunere"
              className="hidden items-center gap-1 rounded-[2px] border border-[#F4EFE6]/15 px-2 py-1 font-mono text-[10px] text-[#C6A87D] hover:bg-[#F4EFE6]/10 sm:inline-flex"
            >
              <Printer className="size-3" />
              <span>PDF</span>
            </button>

            <div className="flex w-full items-center gap-1 rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322] p-0.5 sm:w-auto">
              <button
                type="button"
                onClick={() => setTab("proposal")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1 font-mono text-[11px] transition-colors sm:flex-initial ${
                  tab === "proposal"
                    ? "bg-[#F4EFE6] font-medium text-[#070B14]"
                    : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                }`}
              >
                <Layers className="size-3.5 shrink-0" />
                <span>
                  01 · Propunere<span className="hidden sm:inline"> &amp; Buget</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab("deliverables")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1 font-mono text-[11px] transition-colors sm:flex-initial ${
                  tab === "deliverables"
                    ? "bg-[#F4EFE6] font-medium text-[#070B14]"
                    : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                }`}
              >
                <Film className="size-3.5 shrink-0" />
                <span>
                  02 · Clipuri<span className="hidden sm:inline"> Verificate</span>
                </span>
                {visibleDeliverablesCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    <CheckCircle2 className="size-2.5" />
                    {visibleDeliverablesCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {tab === "proposal" && (
          <nav
            aria-label="Capitole pitch"
            className="mx-auto mt-2.5 hidden max-w-6xl items-center justify-between border-t border-[#F4EFE6]/10 pt-2 xl:flex"
          >
            <div className="flex items-center gap-4">
              {PITCH_CHAPTERS.map((ch) => {
                const isActive = activeChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      document.getElementById(ch.id)?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`font-mono text-[10px] uppercase tracking-[0.08em] transition-colors ${
                      isActive ? "text-[#C6A87D]" : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[10px] tabular-nums text-[#9BA3B4]">
              {budget.toLocaleString("ro-RO")} € · {simulation.selectedCreatorIds.length} creatori
            </span>
          </nav>
        )}

        {/* 2px Editorial Scroll Progress Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#F4EFE6]/5"
        >
          <div
            className="h-full transition-[width] duration-150 ease-out"
            style={{ width: `${scrollPct}%`, backgroundColor: accentColor }}
          />
        </div>
      </div>

      {tab === "proposal" ? (
        <div ref={proposalRef}>
          <PitchHero
            campaign={campaign}
            agency={agency}
            simulation={simulation}
            soundEnabled={soundEnabled}
            motionEnabled={motionEnabled}
            isClientQrView={isClientQrView}
            onJumpToBudget={() => {
              document.getElementById("budget-simulator")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <EditorialMarquee
            agencyName={agency.name}
            brandName={campaign.brandName}
            efficiencyGainPct={simulation.efficiencyGainPct}
            naiveOverlapPct={simulation.naiveOverlapPct}
            optimizedOverlapPct={simulation.optimizedOverlapPct}
            motionEnabled={motionEnabled}
          />
          <BudgetSimulator
            budget={budget}
            recommendedBudget={campaign.budgetEur}
            onBudgetChange={(next) => setBudget(next)}
            simulation={simulation}
            accentColor={accentColor}
            motionEnabled={motionEnabled}
          />
          <CreatorRoster
            campaign={campaign}
            creators={extendedCreators}
            baseCreatorIds={baseCreatorIds}
            selectedIds={simulation.selectedCreatorIds}
            accentColor={accentColor}
          />
          <BrandSafetyProof
            brandName={campaign.brandName}
            creators={extendedCreators}
            selectedIds={simulation.selectedCreatorIds}
            brief={campaign.brief}
            accentColor={accentColor}
          />
          <ConceptsStudio
            campaignId={campaign.id}
            creators={campaign.creators}
            accentColor={accentColor}
          />
          <PitchQrFooter
            campaign={campaign}
            budget={budget}
            currentStatus={effectiveStatus}
            onApproved={(next) => setStatusOverride(next)}
          />
        </div>
      ) : (
        <DeliveryRoom
          key={`${campaign.id}-${campaign.deliverables.length}`}
          deliverables={campaign.deliverables}
          creators={campaign.creators}
          campaignSlug={campaign.pitchSlug}
          brandName={campaign.brandName}
          accentColor={accentColor}
        />
      )}
    </div>
  );
}
