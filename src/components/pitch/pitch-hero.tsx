"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight } from "lucide-react";
import { AI_LABEL, type AgencyTenant, type CampaignDetail, type Niche } from "@/types/schema";
import { getCreatorPortraitSrc, type BudgetSimulation } from "./pitch-fallback-data";
import type { StageCreatorCard } from "./pitch-3d-stage";

const MIN_768_QUERY = "(min-width: 768px)";

function subscribeMin768(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(MIN_768_QUERY);
  mql.addEventListener("change", onStoreChange);
  return () => mql.removeEventListener("change", onStoreChange);
}

function getMin768Snapshot() {
  return typeof window !== "undefined" && window.matchMedia(MIN_768_QUERY).matches;
}

function getMin768ServerSnapshot() {
  return false;
}

const Pitch3DStage = dynamic(
  () => import("./pitch-3d-stage").then((m) => m.Pitch3DStage),
  { ssr: false },
);

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface PitchHeroProps {
  campaign: CampaignDetail;
  agency: AgencyTenant;
  simulation: BudgetSimulation;
  motionEnabled?: boolean;
  isClientQrView?: boolean;
  onJumpToBudget?: () => void;
}

const HERO_NICHE_SHORT: Record<Niche, string> = {
  music: "Muzică",
  gaming_tech: "Gaming",
  fitness_sports: "Fitness",
  food_street: "Street",
  comedy: "Comedie",
  beauty_lifestyle: "Beauty",
};

function formatRoList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} și ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} și ${items[items.length - 1]}`;
}

const HERO_CHAPTERS_BASE = [
  {
    code: "01",
    progressTarget: 0.04,
    line1: "Public nou.",
    line2: "Zero dubluri.",
    caption:
      "Combinăm nișe complementare ca fiecare euro din buget să ajungă la oameni noi, nu la aceiași urmăritori.",
  },
  {
    code: "02",
    progressTarget: 0.5,
    line1: "Verificat ANPC.",
    line2: "Cadru cu cadru.",
    caption:
      "Niciun clip nu intră live fără marcaj #ad vizibil în primele 3 secunde și zero produse rivale în decor.",
  },
] as const;

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

export function PitchHero({
  campaign,
  agency,
  simulation,
  motionEnabled = true,
  isClientQrView = false,
  onJumpToBudget,
}: PitchHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const campaignKey = `${campaign.pitchSlug ?? ""} ${campaign.brandName}`.toLowerCase();
  const heroVariant: "voltz" | "lumina" | "editorial" = campaignKey.includes("lumina")
    ? "lumina"
    : campaignKey.includes("voltz")
      ? "voltz"
      : "editorial";
  const accentColor = agency.primaryColor || "#2563EB";
  const show3DStage = useSyncExternalStore(
    subscribeMin768,
    getMin768Snapshot,
    getMin768ServerSnapshot,
  );
  const heroImageSrc =
    heroVariant === "lumina"
      ? "/assets/lumina-hero.jpg"
      : heroVariant === "voltz"
        ? "/assets/voltz-hero.jpg"
        : campaignKey.includes("trotix")
          ? "/assets/trotix-hero.jpg"
          : null;

  const stageCreators: StageCreatorCard[] = useMemo(() => {
    const activeSet = new Set(simulation.selectedCreatorIds);
    const pool =
      activeSet.size > 0
        ? campaign.creators.filter((cc) => activeSet.has(cc.creatorId))
        : campaign.creators;
    const chosen = (pool.length > 0 ? pool : campaign.creators).slice(0, 4);
    return chosen.map((cc) => {
      const c = cc.creator;
      const handle = c?.handle ?? "@creator";
      return {
        handle,
        fullName: c?.fullName ?? "Creator",
        portraitUrl: getCreatorPortraitSrc(handle, c?.avatarUrl, c?.niche),
        reachLabel: `+${Math.round(cc.uniqueReachEst / 1000)}K`,
      };
    });
  }, [campaign.creators, simulation.selectedCreatorIds]);

  const selectedPool =
    simulation.selectedCreatorIds.length > 0
      ? campaign.creators.filter((cc) => simulation.selectedCreatorIds.includes(cc.creatorId))
      : campaign.creators;
  const scoredPool = (selectedPool.length > 0 ? selectedPool : campaign.creators).filter(
    (cc) => cc.creator,
  );
  const safetyScore =
    scoredPool.length > 0
      ? Math.round(
          scoredPool.reduce((sum, cc) => sum + (cc.creator?.brandSafetyScore ?? 96), 0) /
            scoredPool.length,
        )
      : 96;

  useGSAP(
    () => {
      if (!motionEnabled) return;

      gsap.from(".hero-stagger", {
        y: 16,
        opacity: 0,
        duration: 0.72,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform",
      });

      const mm = gsap.matchMedia();
      if (!isClientQrView) {
        mm.add("(min-width: 1024px)", () => {
          ScrollTrigger.create({
            trigger: containerRef.current,
            start: "top top",
            end: "+=155%",
            pin: true,
            pinSpacing: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              scrollProgressRef.current = self.progress;
              const watermark = containerRef.current?.querySelector(".hero-scroll-watermark");
              if (watermark instanceof HTMLElement) {
                watermark.style.transform = `translate3d(${-110 * self.progress}px, 0, 0)`;
              }
              if (!self.isActive && self.progress > 0) return;
              const p = self.progress;
              const nextIdx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
              setActiveChapterIdx((prev) => (prev === nextIdx ? prev : nextIdx));
            },
          });
        });
      }

      return () => {
        mm.revert();
      };
    },
    { scope: containerRef, dependencies: [motionEnabled, isClientQrView, campaign.id], revertOnUpdate: true },
  );

  const heroChapters = useMemo(() => {
    const seen = new Set<string>();
    const uniqueNiches: string[] = [];
    for (const cc of campaign.creators) {
      const niche = cc.creator?.niche;
      if (!niche) continue;
      const label = HERO_NICHE_SHORT[niche];
      if (!seen.has(label)) {
        seen.add(label);
        uniqueNiches.push(label);
      }
    }
    const ch3Line1 =
      uniqueNiches.length > 0
        ? uniqueNiches.length === 1
          ? "1 nișă."
          : `${uniqueNiches.length} nișe.`
        : `${Math.max(1, campaign.creators.length)} creatori.`;
    const ch3Caption =
      uniqueNiches.length > 0
        ? `${formatRoList(uniqueNiches)} — fiecare creator cu scenariul lui, brand-safety verificat și reach real.`
        : "Fiecare creator din mix are scenariul lui personalizat, brand-safety verificat și reach unic.";

    return [
      ...HERO_CHAPTERS_BASE,
      {
        code: "03",
        progressTarget: 0.92,
        line1: ch3Line1,
        line2: "O campanie.",
        caption: ch3Caption,
      },
    ] as const;
  }, [campaign.creators]);

  const handleSelectChapter = (idx: number) => {
    setActiveChapterIdx(idx);
    const target = heroChapters[idx]?.progressTarget ?? 0;
    gsap.to(scrollProgressRef, {
      current: target,
      duration: 0.75,
      ease: "power2.out",
    });
  };

  const activeChapter = heroChapters[activeChapterIdx] ?? heroChapters[0];
  const watermarkWord = campaign.brandName.split(" ")[0].toUpperCase();

  return (
    <section
      id="pitch-hero"
      ref={containerRef}
      className="relative min-h-[100svh] overflow-hidden bg-black text-white md:h-[100svh] md:min-h-[680px] print:h-auto print:min-h-0 print:py-12 print:break-inside-avoid"
    >
      {/* Subtle Studio Noir ambient halo behind the 3D object */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 28% 48%, ${accentColor}22, transparent 56%)`,
        }}
      />

      {/* Giant Architectural Display Watermark behind the 3D Stage */}
      <div
        aria-hidden="true"
        className="hero-scroll-watermark pointer-events-none absolute inset-x-0 top-[14%] select-none text-center text-[20vw] font-medium leading-none tracking-[-0.04em] text-white/[0.035] will-change-transform lg:pl-[5vw] lg:text-left"
      >
        {watermarkWord}
      </div>

      {/* Desktop 3D WebGL Canvas or Editorial Stage (>=768px only; 0 Three.js on mobile) */}
      <div className="pointer-events-auto absolute inset-0 z-10 hidden md:block print:hidden">
        {show3DStage && (heroVariant === "voltz" || heroVariant === "lumina") ? (
          <Pitch3DStage
            variant={heroVariant}
            creators={stageCreators}
            scrollProgressRef={scrollProgressRef}
            accentColor={accentColor}
          />
        ) : show3DStage && heroVariant === "editorial" ? (
          <div className="mx-auto flex h-full max-w-6xl items-center px-8">
            <div className="relative flex min-h-[420px] w-full max-w-[430px] flex-col justify-between overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#0B0C10]/90 p-8 shadow-2xl">
              {heroImageSrc ? (
                <>
                  <Image
                    src={heroImageSrc}
                    alt={`${campaign.brandName} key visual`}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 1024px) 100vw, 430px"
                    className="object-cover object-center opacity-75"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/25"
                  />
                </>
              ) : (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${accentColor}30, transparent 65%)`,
                  }}
                />
              )}
              <div className="relative z-10">
                <span className="inline-block rounded-full border border-white/15 bg-black/65 px-3 py-1 font-mono text-xs uppercase tracking-[0.04em] text-white/85 backdrop-blur-md">
                  {campaign.brief?.industry || agency.name}
                </span>
              </div>
              <div className="relative z-10 mt-12">
                <div className="text-4xl font-medium leading-[0.98] tracking-[-0.04em] text-white">
                  {campaign.brandName}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  {campaign.brief?.objective ||
                    `Propunere interactivă ${agency.name} cu creatori verificați și simulator anti-overlap.`}
                </p>
                <div className="mt-6 flex items-center justify-between border-t border-white/[0.12] pt-4 font-mono text-xs text-white/75">
                  <span>{agency.name}</span>
                  <span style={{ color: accentColor }}>
                    {campaign.budgetEur.toLocaleString("ro-RO")} €
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Studio Noir Typography, Mobile Showcase Frame & Pill Controls */}
      <div className="pointer-events-none relative z-20 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-between px-5 pb-8 pt-20 sm:px-8 md:h-full md:min-h-0 md:justify-center md:pb-10 md:pt-24">
        {/* Clean Framed Studio Product Visual on Mobile (<768px) above headline */}
        <div className="relative mb-5 h-[25vh] min-h-[180px] max-h-[230px] w-full overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#0B0C10] md:hidden print:hidden">
          {heroImageSrc ? (
            <>
              <Image
                src={heroImageSrc}
                alt={`${campaign.brandName} studio key visual`}
                fill
                priority
                loading="eager"
                sizes="100vw"
                className="object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25"
              />
            </>
          ) : (
            <div
              className="flex h-full flex-col justify-between p-5"
              style={{
                background: `radial-gradient(circle at 25% 30%, ${accentColor}35, #0B0C10 72%)`,
              }}
            >
              <span className="w-fit rounded-full border border-white/15 bg-black/60 px-3 py-1 font-mono text-xs uppercase text-white/80">
                {campaign.brief?.industry || agency.name}
              </span>
              <div className="text-2xl font-medium tracking-[-0.03em] text-white">
                {campaign.brandName}
              </div>
            </div>
          )}
          <div className="absolute inset-x-4 bottom-3 flex items-center justify-between font-mono text-xs text-white/85">
            <span>{campaign.brandName}</span>
            <span style={{ color: accentColor }}>
              {campaign.budgetEur.toLocaleString("ro-RO")} €
            </span>
          </div>
        </div>

        <div className="lg:ml-auto lg:w-[44%]">
          <div className="hero-stagger flex items-center gap-2 font-mono text-xs uppercase tracking-[0.04em] text-white/55">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>
              ({activeChapter.code}) • {agency.name} × {campaign.brandName}
            </span>
          </div>

          <h1 className="hero-stagger mt-3 text-[clamp(36px,5.6vw,84px)] font-medium leading-[0.95] tracking-[-0.04em] md:mt-4">
            <span className="block text-white">{activeChapter.line1}</span>
            <span className="block text-white/35">{activeChapter.line2}</span>
          </h1>

          <p className="hero-stagger mt-4 max-w-md text-[15px] leading-relaxed text-white/70 sm:text-[17px] md:mt-5">
            {activeChapter.caption}
          </p>

          <div className="hero-stagger pointer-events-auto mt-6 flex flex-wrap items-center gap-4 md:mt-7">
            <button
              type="button"
              onClick={() => {
                onJumpToBudget?.();
              }}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              <span>Simulează bugetul</span>
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
            </button>
            <span
              className="font-mono text-xs font-medium tabular-nums"
              style={{ color: accentColor }}
            >
              +{simulation.efficiencyGainPct}% reach unic
            </span>
          </div>

          <div className="hero-stagger mt-4 hidden font-mono text-xs uppercase tracking-[0.06em] text-white/45 md:block">
            {heroVariant === "editorial"
              ? "Scroll pentru capitole"
              : "Trage obiectul 3D • Scroll pentru capitole"}
          </div>
        </div>

        {/* Bottom Bare Exhibition Strip */}
        <div className="mt-7 flex flex-col gap-4 border-t border-white/[0.08] pt-4 lg:absolute lg:inset-x-8 lg:bottom-7 lg:mt-0 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-3 gap-3 font-mono text-xs text-white/55 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1">
            <div>
              <strong className="block font-sans text-lg font-medium tabular-nums text-white sm:inline">
                {formatCompact(simulation.optimizedUniqueReach)}
              </strong>{" "}
              <span className="text-xs text-white/55">reach unic</span>
            </div>
            <span className="hidden sm:inline" aria-hidden="true">•</span>
            <div>
              <strong className="block font-sans text-lg font-medium tabular-nums text-white sm:inline">
                {Math.round(simulation.naiveOverlapPct * 100)}% →{" "}
                {Math.round(simulation.optimizedOverlapPct * 100)}%
              </strong>{" "}
              <span className="text-xs text-white/55">overlap</span>
            </div>
            <span className="hidden sm:inline" aria-hidden="true">•</span>
            <div>
              <strong className="block font-sans text-lg font-medium tabular-nums text-white sm:inline">
                {safetyScore}/100
              </strong>{" "}
              <span className="text-xs text-white/55">safety</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <div className="flex items-center gap-2" role="group" aria-label="Capitole 3D">
              {heroChapters.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <button
                    key={ch.code}
                    type="button"
                    onClick={() => handleSelectChapter(idx)}
                    aria-label={`Capitol ${ch.code}: ${ch.line1} ${ch.line2}`}
                    className={`min-h-[40px] min-w-[48px] rounded-full px-3.5 py-2 font-mono text-xs tabular-nums transition-colors ${
                      isActive
                        ? "bg-white font-medium text-black"
                        : "bg-[#15161C] text-white/65 hover:bg-white hover:text-black"
                    }`}
                  >
                    ({ch.code})
                  </button>
                );
              })}
            </div>
            <span className="hidden rounded-full bg-[#15161C] px-3 py-1.5 font-mono text-xs text-white/55 sm:inline-block">
              {AI_LABEL}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
