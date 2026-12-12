"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight } from "lucide-react";
import { AI_LABEL, type AgencyTenant, type CampaignDetail } from "@/types/schema";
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
  soundEnabled?: boolean;
  motionEnabled?: boolean;
  isClientQrView?: boolean;
  onJumpToBudget?: () => void;
}

const HERO_CHAPTERS = [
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
  {
    code: "03",
    progressTarget: 0.92,
    line1: "4 nișe.",
    line2: "O campanie.",
    caption:
      "Muzică, Gaming, Sport și Street — fiecare creator cu scenariul lui, brand-safety verificat și reach real.",
  },
] as const;

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

export function playSoftClickTone() {
  if (typeof window === "undefined") return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function PitchHero({
  campaign,
  agency,
  simulation,
  soundEnabled = false,
  motionEnabled = true,
  isClientQrView = false,
  onJumpToBudget,
}: PitchHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const isLumina =
    campaign.pitchSlug?.includes("lumina") ||
    campaign.brandName.toLowerCase().includes("lumina");
  const accentColor = agency.primaryColor || "#2563EB";
  const show3DStage = useSyncExternalStore(
    subscribeMin768,
    getMin768Snapshot,
    getMin768ServerSnapshot,
  );
  const heroImageSrc = isLumina ? "/assets/lumina-hero.jpg" : "/assets/voltz-hero.jpg";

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

  const handleSelectChapter = (idx: number) => {
    if (soundEnabled) playSoftClickTone();
    setActiveChapterIdx(idx);
    const target = HERO_CHAPTERS[idx]?.progressTarget ?? 0;
    gsap.to(scrollProgressRef, {
      current: target,
      duration: 0.75,
      ease: "power2.out",
    });
  };

  const activeChapter = HERO_CHAPTERS[activeChapterIdx] ?? HERO_CHAPTERS[0];
  const watermarkWord = campaign.brandName.split(" ")[0].toUpperCase();

  return (
    <section
      id="pitch-hero"
      ref={containerRef}
      className="relative h-[100svh] min-h-[680px] overflow-hidden bg-black text-white print:h-auto print:min-h-0 print:py-12 print:break-inside-avoid"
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

      {/* Full-Viewport Interactive 3D WebGL Canvas (>=768px) or Studio Key Visual (<768px) */}
      <div className="absolute inset-0 z-10 print:hidden">
        {show3DStage ? (
          <Pitch3DStage
            variant={isLumina ? "lumina" : "voltz"}
            creators={stageCreators}
            scrollProgressRef={scrollProgressRef}
            accentColor={accentColor}
          />
        ) : (
          <div className="relative h-full w-full">
            <Image
              src={heroImageSrc}
              alt={`${campaign.brandName} studio key visual`}
              fill
              priority
              sizes="100vw"
              className="object-cover object-center opacity-70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/65"
            />
          </div>
        )}
      </div>

      {/* Subtle mobile bottom fade so text reads crisply below the 3D object */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-[54%] lg:hidden print:hidden"
        style={{
          background: "linear-gradient(to top, #000000 62%, rgba(0,0,0,0))",
        }}
      />

      {/* Naked Studio Noir Typography & Pill Controls */}
      <div className="pointer-events-none relative z-20 mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-8 pt-24 sm:px-8 sm:pb-10 lg:justify-center">
        <div className="lg:ml-auto lg:w-[44%]">
          <div className="hero-stagger flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>
              ({activeChapter.code}) • {agency.name} × {campaign.brandName}
            </span>
          </div>

          <h1 className="hero-stagger mt-4 text-[clamp(42px,5.6vw,84px)] font-medium leading-[0.95] tracking-[-0.04em]">
            <span className="block text-white">{activeChapter.line1}</span>
            <span className="block text-white/35">{activeChapter.line2}</span>
          </h1>

          <p className="hero-stagger mt-5 max-w-md text-[15px] leading-relaxed text-white/70 sm:text-[17px]">
            {activeChapter.caption}
          </p>

          <div className="hero-stagger pointer-events-auto mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                if (soundEnabled) playSoftClickTone();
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

          <div className="hero-stagger mt-4 hidden font-mono text-[10px] uppercase tracking-[0.06em] text-white/40 md:block">
            Trage obiectul 3D • Scroll pentru capitole
          </div>
        </div>

        {/* Bottom Bare Exhibition Strip */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/[0.08] pt-4 lg:absolute lg:inset-x-8 lg:bottom-7 lg:mt-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-white/50">
            <span>
              <strong className="font-sans text-lg font-medium tabular-nums text-white">
                {formatCompact(simulation.optimizedUniqueReach)}
              </strong>{" "}
              reach unic
            </span>
            <span>•</span>
            <span>
              <strong className="font-sans text-lg font-medium tabular-nums text-white">
                {Math.round(simulation.naiveOverlapPct * 100)}% →{" "}
                {Math.round(simulation.optimizedOverlapPct * 100)}%
              </strong>{" "}
              overlap
            </span>
            <span>•</span>
            <span>
              <strong className="font-sans text-lg font-medium tabular-nums text-white">
                {safetyScore}/100
              </strong>{" "}
              safety
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <div className="flex items-center gap-1.5" role="group" aria-label="Capitole 3D">
              {HERO_CHAPTERS.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <button
                    key={ch.code}
                    type="button"
                    onClick={() => handleSelectChapter(idx)}
                    aria-label={`Capitol ${ch.code}: ${ch.line1} ${ch.line2}`}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      isActive
                        ? "bg-white font-medium text-black"
                        : "bg-[#15161C] text-white/60 hover:bg-white hover:text-black"
                    }`}
                  >
                    ({ch.code})
                  </button>
                );
              })}
            </div>
            <span className="hidden rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-[10px] text-white/50 sm:inline-block">
              {AI_LABEL}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
