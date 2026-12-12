"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowLeft, CheckCircle2, Film, Layers, Printer, Volume2, VolumeX } from "lucide-react";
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

export function PitchClient({ slug, isClientQrView, agencySlug }: PitchClientProps) {
  const [campaign, setCampaign] = useState<CampaignDetail>(() => resolveCampaignClient(slug));
  const [statusOverride, setStatusOverride] = useState<CampaignStatus | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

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

  useGSAP(
    () => {
      if (tab !== "proposal") return;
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
    { scope: proposalRef, dependencies: [tab, campaign.id, isClientQrView], revertOnUpdate: true },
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
          ? "fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-[#EAE5DA]"
          : "min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#EAE5DA]"
      }
    >
      {/* Razor-thin 2px Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-50 h-[2px] transition-[width] duration-150 ease-out print:hidden"
        style={{ width: `${scrollPct}%`, backgroundColor: accentColor }}
      />

      {/* Ultra-minimal Dual Floating Glass Pills — senbuzy-style decluttered chrome */}
      <header className="pointer-events-none fixed inset-x-4 top-4 z-40 mx-auto flex max-w-6xl items-center justify-between gap-2 sm:inset-x-8 print:hidden">
        {/* Left Brand Pill */}
        <div className="pointer-events-auto flex min-w-0 max-w-[175px] items-center gap-2 rounded-full border border-[#141413]/12 bg-[#FAF8F4]/82 px-3 py-1.5 text-[#141413] shadow-[0_6px_24px_-10px_rgba(20,20,19,0.2)] backdrop-blur-md sm:max-w-none sm:gap-2.5 sm:px-3.5">
          {!isClientQrView && (
            <Link
              href={ROUTES.brand}
              aria-label="Înapoi la portal"
              className="inline-flex shrink-0 items-center gap-1 rounded-full pr-0.5 font-mono text-[11px] text-[#5B574F] hover:text-[#141413] sm:pr-1"
            >
              <ArrowLeft className="size-3.5" />
            </Link>
          )}
          <span
            className="inline-block size-2 shrink-0 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <span className="truncate font-mono text-[11px] tracking-wide text-[#141413]">
            <span className="hidden sm:inline">{agency.name} × </span>
            <strong>{campaign.brandName}</strong>
          </span>
          {live && (
            <span
              title="Conectat Live"
              className="inline-block size-1.5 animate-pulse rounded-full bg-[#16A34A]"
            />
          )}
          {!isClientQrView && (
            <div className="hidden items-center gap-1 border-l border-[#141413]/12 pl-2 md:flex">
              {demoCampaigns.map((c) => {
                const targetSlug = c.pitchSlug ?? c.id;
                const active = targetSlug === slug || c.id === campaign.id;
                return (
                  <Link
                    key={c.id}
                    href={ROUTES.pitch(targetSlug)}
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors ${
                      active
                        ? "bg-[#141413] font-medium text-[#FAF8F4]"
                        : "text-[#5B574F] hover:text-[#141413]"
                    }`}
                  >
                    {c.brandName.split(" ")[0]}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Controls Pill */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#141413]/12 bg-[#FAF8F4]/82 p-1 text-[#141413] shadow-[0_6px_24px_-10px_rgba(20,20,19,0.2)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => setTab("proposal")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
              tab === "proposal"
                ? "bg-[#141413] font-medium text-[#FAF8F4]"
                : "text-[#5B574F] hover:text-[#141413]"
            }`}
          >
            <Layers className="size-3 shrink-0" />
            <span>Propunere</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("deliverables")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
              tab === "deliverables"
                ? "bg-[#141413] font-medium text-[#FAF8F4]"
                : "text-[#5B574F] hover:text-[#141413]"
            }`}
          >
            <Film className="size-3 shrink-0" />
            <span>Clipuri</span>
            {visibleDeliverablesCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                <CheckCircle2 className="size-2.5" />
                {visibleDeliverablesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playSoftClickTone();
            }}
            aria-label="Activează sau oprește sunetul UI"
            className="hidden size-7 items-center justify-center rounded-full text-[#5B574F] hover:bg-[#141413]/8 hover:text-[#141413] sm:inline-flex"
          >
            {soundEnabled ? <Volume2 className="size-3.5 text-[#2563EB]" /> : <VolumeX className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Exportă PDF propunere"
            className="hidden size-7 items-center justify-center rounded-full text-[#5B574F] hover:bg-[#141413]/8 hover:text-[#141413] sm:inline-flex"
          >
            <Printer className="size-3.5" />
          </button>
        </div>
      </header>

      {tab === "proposal" ? (
        <div ref={proposalRef}>
          <PitchHero
            campaign={campaign}
            agency={agency}
            simulation={simulation}
            soundEnabled={soundEnabled}
            motionEnabled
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
            motionEnabled
          />
          <BudgetSimulator
            budget={budget}
            recommendedBudget={campaign.budgetEur}
            onBudgetChange={(next) => setBudget(next)}
            simulation={simulation}
            accentColor={accentColor}
            motionEnabled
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
        <div className="bg-[#070B14] pt-16">
          <DeliveryRoom
            key={`${campaign.id}-${campaign.deliverables.length}`}
            deliverables={campaign.deliverables}
            creators={campaign.creators}
            campaignSlug={campaign.pitchSlug}
            brandName={campaign.brandName}
            accentColor={accentColor}
          />
        </div>
      )}
    </div>
  );
}
