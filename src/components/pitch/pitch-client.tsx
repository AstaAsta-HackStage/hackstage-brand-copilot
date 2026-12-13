"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowLeft, CheckCircle2, Film, Layers, RotateCw } from "lucide-react";
import type { CampaignCreator, CampaignDetail, CampaignStatus } from "@/types/schema";
import { ROUTES, type AccountRole } from "@/lib/routes";
import {
  findCampaignClient,
  getExtendedCampaignCreators,
  resolveAgencyClient,
  simulateBudgetMix,
} from "./pitch-fallback-data";
import { PitchHero } from "./pitch-hero";
import { EditorialMarquee } from "./editorial-marquee";
import { BudgetSimulator } from "./budget-simulator";
import { CreatorRoster } from "./creator-roster";
import { BrandSafetyProof } from "./brand-safety-proof";
import { ConceptsStudio } from "./concepts-studio";
import { DeliveredClipsSection } from "./delivered-clips-section";
import { PitchQrFooter } from "./pitch-qr-footer";
import { DeliveryRoom } from "../brand/delivery-room";
import { useCampaignRealtime } from "@/lib/realtime";

interface PitchClientProps {
  slug: string;
  isClientQrView: boolean;
  sessionUser?: { role: AccountRole; campaignIds: string[] } | null;
}

const TABS = ["proposal", "deliverables"] as const;
const RETRY_DELAYS_MS = [400, 900] as const;

export function PitchClient({ slug, isClientQrView, sessionUser = null }: PitchClientProps) {
  const [campaign, setCampaign] = useState<CampaignDetail | null>(() => findCampaignClient(slug));
  const [loadState, setLoadState] = useState<"ready" | "loading" | "not_found" | "error">(() =>
    findCampaignClient(slug) ? "ready" : "loading",
  );
  const [statusOverride, setStatusOverride] = useState<CampaignStatus | null>(null);
  const [scrollPct, setScrollPct] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const proposalRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS).withDefault("proposal"),
  );

  const [budget, setBudget] = useQueryState(
    "budget",
    parseAsInteger.withDefault(campaign?.budgetEur || 15000),
  );

  const fetchLiveCampaign = useCallback(
    async (signal?: AbortSignal) => {
      const hasLocalFallback = Boolean(findCampaignClient(slug));
      const url = `/api/campaigns/${encodeURIComponent(slug)}?slug=${encodeURIComponent(slug)}`;

      for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
        if (signal?.aborted) return;
        try {
          const res = await fetch(url, { signal });
          if (res.status === 404) {
            if (!hasLocalFallback && !signal?.aborted) {
              setLoadState("not_found");
            }
            return;
          }
          if (res.ok) {
            const json = (await res.json()) as { campaign?: CampaignDetail };
            if (json.campaign && !signal?.aborted) {
              setCampaign(json.campaign);
              setLoadState("ready");
              return;
            }
          }
        } catch (err) {
          if (signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
            return;
          }
        }

        const delayMs = RETRY_DELAYS_MS[attempt];
        if (delayMs !== undefined && !signal?.aborted) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }

      if (!hasLocalFallback && !signal?.aborted) {
        setLoadState("error");
      }
    },
    [slug],
  );

  useEffect(() => {
    const controller = new AbortController();
    const init = async () => {
      await fetchLiveCampaign(controller.signal);
    };
    void init();
    return () => {
      controller.abort();
    };
  }, [fetchLiveCampaign]);

  const { live } = useCampaignRealtime(campaign?.id ?? null, (change) => {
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
      if (tab !== "proposal" || !campaign) return;
      gsap.registerPlugin(ScrollTrigger);
      const targets = gsap.utils.toArray<HTMLElement>("[data-reveal]", proposalRef.current);
      for (const el of targets) {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.7,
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
    { scope: proposalRef, dependencies: [tab, campaign?.id ?? "", isClientQrView], revertOnUpdate: true },
  );

  if (!campaign) {
    if (loadState === "loading") {
      return (
        <div className="flex min-h-screen items-center justify-center bg-black font-mono text-xs text-white/60">
          Se încarcă propunerea interactivă...
        </div>
      );
    }

    if (loadState === "error") {
      return (
        <div className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
          <div className="w-full max-w-md rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-8 text-center">
            <div className="font-mono text-xs uppercase tracking-[0.06em] text-white/50">
              Eroare temporară de încărcare
            </div>
            <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-white">
              Nu am putut încărca propunerea
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/65">
              Conexiunea sau serverul nu au răspuns la timp. Reîncearcă în câteva secunde.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setLoadState("loading");
                  void fetchLiveCampaign();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
              >
                <RotateCw className="size-4" />
                <span>Reîncearcă</span>
              </button>
              <Link
                href={ROUTES.brand}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
              >
                <ArrowLeft className="size-4" />
                <span>Portal Client</span>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-8 text-center">
          <div className="font-mono text-xs uppercase tracking-[0.06em] text-white/50">
            Pitch 404 • QR Indisponibil
          </div>
          <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-white">
            Link invalid
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-white/65">
            Această propunere nu există sau codul QR a expirat. Verifică link-ul primit de la agenție.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              href={ROUTES.brand}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              <ArrowLeft className="size-4" />
              <span>Înapoi la Portal Client</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const agency = resolveAgencyClient(campaign.agencyId);
  const accentColor = agency.primaryColor || "#2563EB";
  const effectiveStatus = statusOverride ?? campaign.status;
  const simulation = simulateBudgetMix(campaign, budget);
  const extendedCreators = getExtendedCampaignCreators(campaign);
  const baseCreatorIds = campaign.creators.map((c) => c.creatorId);

  const visibleDeliverablesCount = campaign.deliverables.filter((d) =>
    ["agency_approved", "brand_approved", "revision_requested"].includes(d.status),
  ).length;

  const handleCreatorUpdated = (updated: CampaignCreator) => {
    setCampaign((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        creators: prev.creators.map((cc) =>
          cc.creatorId === updated.creatorId
            ? { ...updated, creator: updated.creator ?? cc.creator }
            : cc,
        ),
      };
    });
  };

  return (
    <div
      ref={scrollContainerRef}
      className={
        isClientQrView
          ? "fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-black text-white"
          : "min-h-screen w-full max-w-[100vw] overflow-x-clip bg-black text-white"
      }
    >
      {/* Razor-thin 2px Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-50 h-[2px] transition-[width] duration-150 ease-out print:hidden"
        style={{ width: `${scrollPct}%`, backgroundColor: accentColor }}
      />

      {/* Minimal Dual Floating Studio Noir Glass Pills */}
      <header className="pointer-events-none fixed inset-x-4 top-4 z-40 mx-auto flex max-w-6xl items-center justify-between gap-2 sm:inset-x-8 print:hidden">
        {/* Left Brand Pill */}
        <div className="pointer-events-auto flex min-w-0 max-w-[190px] items-center gap-1.5 rounded-full border border-white/10 bg-[#0B0C10]/80 px-2.5 py-1 text-white backdrop-blur-xl sm:max-w-none sm:gap-2 sm:px-3.5">
          {!isClientQrView && (
            <Link
              href={ROUTES.brand}
              aria-label="Înapoi la portal"
              className="inline-flex min-h-[40px] min-w-[40px] -ml-1 shrink-0 items-center justify-center rounded-full font-mono text-xs text-white/65 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="size-4" />
            </Link>
          )}
          <span
            className="inline-block size-2 shrink-0 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <span className="truncate font-mono text-xs tracking-wide text-white">
            <span className="hidden sm:inline">{agency.name} × </span>
            <strong>{campaign.brandName}</strong>
          </span>
          {live && (
            <span
              title="Conectat Live"
              className="inline-block size-1.5 shrink-0 animate-pulse rounded-full bg-[#4ADE80]"
            />
          )}
        </div>

        {/* Right Controls Pill */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-[#0B0C10]/80 p-1 text-white backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setTab("proposal")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 font-mono text-xs transition-colors ${
              tab === "proposal"
                ? "bg-white font-medium text-black"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Layers className="size-3.5 shrink-0" />
            <span>Propunere</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("deliverables")}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 font-mono text-xs transition-colors ${
              tab === "deliverables"
                ? "bg-white font-medium text-black"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Film className="size-3.5 shrink-0" />
            <span>Clipuri</span>
            {visibleDeliverablesCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A] px-2 py-0.5 text-xs font-semibold text-white">
                <CheckCircle2 className="size-3" />
                {visibleDeliverablesCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {tab === "proposal" ? (
        <div ref={proposalRef}>
          <PitchHero
            campaign={campaign}
            agency={agency}
            simulation={simulation}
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
            effectiveStatus={effectiveStatus}
            pitchSlug={slug}
            sessionUser={sessionUser}
            creators={extendedCreators}
            baseCreatorIds={baseCreatorIds}
            selectedIds={simulation.selectedCreatorIds}
            accentColor={accentColor}
            onCreatorUpdated={handleCreatorUpdated}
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
            brandName={campaign.brandName}
            pitchSlug={campaign.pitchSlug}
            creators={campaign.creators}
            accentColor={accentColor}
          />
          <DeliveredClipsSection
            deliverables={campaign.deliverables}
            creators={campaign.creators}
            brandName={campaign.brandName}
            campaignSlug={campaign.pitchSlug}
            accentColor={accentColor}
          />
          <PitchQrFooter
            campaign={campaign}
            budget={budget}
            currentStatus={effectiveStatus}
            accentColor={accentColor}
            onApproved={(next) => setStatusOverride(next)}
          />
        </div>
      ) : (
        <div className="bg-black pt-16">
          <DeliveryRoom
            key={`${campaign.id}-${campaign.deliverables.length}`}
            deliverables={campaign.deliverables}
            creators={campaign.creators}
            campaignId={campaign.id}
            campaignSlug={campaign.pitchSlug}
            brandName={campaign.brandName}
            accentColor={accentColor}
          />
        </div>
      )}
    </div>
  );
}
