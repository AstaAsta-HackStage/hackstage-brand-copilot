"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { AgencyTenant, CampaignDetail } from "@/types/schema";
import { AI_LABEL } from "@/types/schema";
import { getCreatorPortraitSrc, type BudgetSimulation } from "./pitch-fallback-data";
import { Pitch3DStage, type StageCreatorCard } from "./pitch-3d-stage";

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
    headline: "Public nou. Zero dubluri.",
    caption:
      "Combinăm nișe complementare ca fiecare euro din buget să ajungă la oameni noi, nu la aceiași urmăritori.",
  },
  {
    code: "02",
    progressTarget: 0.5,
    headline: "Verificat ANPC. Cadru cu cadru.",
    caption:
      "Niciun clip nu intră live fără marcaj #ad vizibil în primele 3 secunde și zero produse rivale în decor.",
  },
  {
    code: "03",
    progressTarget: 0.92,
    headline: "4 nișe. O singură campanie.",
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
  const bgColor = isLumina ? "#F3ECE2" : "#EAE5DA";
  const watermarkWord = campaign.brandName.split(" ")[0].toUpperCase();

  return (
    <section
      id="pitch-hero"
      ref={containerRef}
      style={{ backgroundColor: bgColor }}
      className="relative h-[100svh] min-h-[680px] overflow-hidden text-[#141413] print:h-auto print:min-h-0 print:py-12 print:break-inside-avoid"
    >
      {/* Tactile Diagonal Woven Twill Pattern — inspired by senbuzy physical studio surface */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]">
        <defs>
          <pattern id="studio-twill" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M-3,3 l6,-6 M0,12 l12,-12 M9,15 l6,-6" stroke="#8C8373" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#studio-twill)" />
      </svg>

      {/* Soft Key Studio Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLumina
            ? "radial-gradient(circle at 32% 46%, rgba(255,255,255,0.82), transparent 64%)"
            : "radial-gradient(circle at 32% 46%, rgba(255,255,255,0.75), transparent 62%)",
        }}
      />

      {/* Giant Architectural Editorial Watermark behind the 3D Stage */}
      <div
        aria-hidden="true"
        className="hero-scroll-watermark pointer-events-none absolute inset-x-0 top-[14%] select-none text-center font-serif text-[20vw] font-semibold leading-none tracking-tight text-[#141413]/[0.055] will-change-transform lg:text-left lg:pl-[5vw]"
      >
        {watermarkWord}
      </div>

      {/* Full-Viewport Interactive 3D WebGL Canvas */}
      <div className="absolute inset-0 z-10 print:hidden">
        <Pitch3DStage
          variant={isLumina ? "lumina" : "voltz"}
          creators={stageCreators}
          scrollProgressRef={scrollProgressRef}
          accentColor={accentColor}
        />
      </div>

      {/* Subtle mobile bottom backdrop scrim so text sits crisply below 3D product */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-[54%] lg:hidden print:hidden"
        style={{
          background: `linear-gradient(to top, ${bgColor} 64%, rgba(234,229,218,0))`,
        }}
      />

      {/* Naked Floating Editorial Typography & Controls (zero boxes, zero dark fog) */}
      <div className="pointer-events-none relative z-20 mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-8 pt-24 sm:px-8 sm:pb-10 lg:justify-center">
        <div className="lg:ml-auto lg:w-[44%]">
          <div className="hero-stagger flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#5B574F]">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>
              {activeChapter.code} / 03 · {agency.name} × {campaign.brandName}
            </span>
          </div>

          <h1 className="hero-stagger mt-3.5 font-serif text-[2.35rem] font-medium leading-[1.02] tracking-tight text-[#141413] sm:text-5xl lg:text-[3.65rem]">
            {activeChapter.headline}
          </h1>

          <p className="hero-stagger mt-4 max-w-md text-base leading-relaxed text-[#4A4740] sm:text-[17px]">
            {activeChapter.caption}
          </p>

          <div className="hero-stagger pointer-events-auto mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                if (soundEnabled) playSoftClickTone();
                onJumpToBudget?.();
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#141413] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F6F3EC] transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Simulează bugetul →
            </button>
            <span className="font-mono text-xs font-medium tabular-nums text-[#2563EB]">
              +{simulation.efficiencyGainPct}% reach unic
            </span>
          </div>

          <div className="hero-stagger mt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7A756B]">
            Trage obiectul 3D pentru rotire · Scroll pentru capitole
          </div>
        </div>

        {/* Bottom Naked Exhibition Strip */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-[#141413]/12 pt-4 lg:absolute lg:inset-x-8 lg:bottom-7 lg:mt-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-[#2E2C28]">
            <span>
              <strong className="font-serif text-lg font-semibold tabular-nums text-[#141413]">
                {formatCompact(simulation.optimizedUniqueReach)}
              </strong>{" "}
              reach unic
            </span>
            <span className="text-[#9E978B]">·</span>
            <span>
              <strong className="font-serif text-lg font-semibold tabular-nums text-[#141413]">
                {Math.round(simulation.naiveOverlapPct * 100)}% →{" "}
                {Math.round(simulation.optimizedOverlapPct * 100)}%
              </strong>{" "}
              overlap
            </span>
            <span className="text-[#9E978B]">·</span>
            <span>
              <strong className="font-serif text-lg font-semibold tabular-nums text-[#141413]">
                {safetyScore}/100
              </strong>{" "}
              safety
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-4">
            <div className="flex items-center gap-1.5" role="group" aria-label="Capitole 3D">
              {HERO_CHAPTERS.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <button
                    key={ch.code}
                    type="button"
                    onClick={() => handleSelectChapter(idx)}
                    aria-label={`Capitol ${ch.code}: ${ch.headline}`}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      isActive
                        ? "bg-[#141413] font-semibold text-[#F6F3EC]"
                        : "text-[#5B574F] hover:bg-[#141413]/10 hover:text-[#141413]"
                    }`}
                  >
                    {ch.code}
                  </button>
                );
              })}
            </div>
            <span className="hidden font-mono text-[10px] text-[#6B675E] sm:inline">
              {AI_LABEL}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
