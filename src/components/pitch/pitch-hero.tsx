"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { AgencyTenant, CampaignDetail } from "@/types/schema";
import { AI_LABEL } from "@/types/schema";
import { AgencyWordmark } from "./agency-wordmark";
import { AnimatedNumber } from "./animated-number";
import type { BudgetSimulation } from "./pitch-fallback-data";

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
    label: "PUBLIC NOU, ZERO DUBLURI",
    detail:
      "Combinăm nișe complementare (Muzică, Gaming, Fitness, Street) ca bugetul să ajungă la oameni diferiți, nu la aceiași fani.",
    scale: 1.04,
    xPercent: 0,
    yPercent: 0,
  },
  {
    code: "02",
    label: "PRE-CHECK ANPC & CONCURENȚĂ",
    detail:
      "Niciun clip nu pleacă la postare fără marcaj #ad vizibil și verificare AI că nu apar branduri rivale în cadru.",
    scale: 1.24,
    xPercent: -4,
    yPercent: -3,
  },
  {
    code: "03",
    label: "BRAND-SAFETY CREATORI",
    detail:
      "Fiecare creator din propunere are istoricul de postări verificat pentru ton, context și zero riscuri de imagine.",
    scale: 1.35,
    xPercent: 3,
    yPercent: -6,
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
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const isLumina =
    campaign.pitchSlug?.includes("lumina") ||
    campaign.brandName.toLowerCase().includes("lumina");
  const heroImageSrc = isLumina ? "/assets/lumina-hero.jpg" : "/assets/voltz-hero.jpg";

  const heroLead = isLumina
    ? "Lansare Lumina Glow Serum pentru publicul 18–28 din urbanul mare — mix curat de beauty, sport și comedie, cu verificare ANPC pe fiecare clip."
    : campaign.brandName.toLowerCase().includes("voltz")
      ? "Lansare VOLTZ Zero (fără zahăr) pentru Gen-Z din orașele universitare — reach unic maxim pe muzică, gaming, fitness și street, fără branduri rivale în cadru."
      : campaign.brief?.objective ??
        "Am selectat creatori cu audiențe complementare, am pregătit scenariile de filmare și verificăm fiecare clip ANPC înainte să iasă live.";

  useGSAP(
    () => {
      if (!motionEnabled) return;

      gsap.from(".hero-stagger", {
        y: 18,
        opacity: 0,
        duration: 0.72,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform",
      });

      const mm = gsap.matchMedia();
      if (!isClientQrView) {
        mm.add("(min-width: 1024px)", () => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: containerRef.current,
              start: "top 88px",
              end: "+=135%",
              pin: true,
              pinSpacing: true,
              scrub: 0.7,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                if (!self.isActive && self.progress > 0) return;
                const p = self.progress;
                const nextIdx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
                setActiveChapterIdx((prev) => (prev === nextIdx ? prev : nextIdx));
              },
            },
          });

          tl.fromTo(
            ".hero-camera-stage",
            { scale: 1.04, xPercent: 0, yPercent: 0 },
            { scale: 1.24, xPercent: -4, yPercent: -3, ease: "none", duration: 0.5 },
            0,
          )
            .to(
              ".hero-camera-stage",
              { scale: 1.35, xPercent: 3, yPercent: -6, ease: "none", duration: 0.5 },
              0.5,
            )
            .fromTo(
              ".hero-scroll-ring",
              { rotation: 0, scale: 1 },
              { rotation: 72, scale: 1.14, ease: "none", duration: 1 },
              0,
            )
            .fromTo(
              ".hero-scroll-watermark",
              { x: 0 },
              { x: -90, ease: "none", duration: 1 },
              0,
            );
        });
      }

      const handleMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        gsap.to(".hero-ptr-wrap", {
          x: nx * -22,
          y: ny * -14,
          duration: 0.7,
          ease: "power2.out",
        });
        gsap.to(".hero-ptr-ring", {
          x: nx * 18,
          y: ny * 12,
          duration: 0.7,
          ease: "power2.out",
        });
      };

      const handleLeave = () => {
        gsap.to(".hero-ptr-wrap", { x: 0, y: 0, duration: 0.65, ease: "power2.out" });
        gsap.to(".hero-ptr-ring", { x: 0, y: 0, duration: 0.65, ease: "power2.out" });
      };

      const node = containerRef.current;
      node?.addEventListener("pointermove", handleMove);
      node?.addEventListener("pointerleave", handleLeave);

      return () => {
        mm.revert();
        node?.removeEventListener("pointermove", handleMove);
        node?.removeEventListener("pointerleave", handleLeave);
      };
    },
    { scope: containerRef, dependencies: [motionEnabled, isClientQrView, campaign.id], revertOnUpdate: true },
  );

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

  const activeChapter = HERO_CHAPTERS[activeChapterIdx] ?? HERO_CHAPTERS[0];

  return (
    <section
      id="pitch-hero"
      ref={containerRef}
      className="relative flex min-h-[86vh] flex-col justify-between overflow-hidden bg-[#070B14] text-[#F4EFE6] lg:min-h-[calc(100vh-88px)] print:min-h-0 print:break-inside-avoid"
    >
      {/* Full-bleed Studio Backdrop — outer handles ScrollTrigger camera scrub, inner handles Pointer parallax */}
      <div
        aria-hidden="true"
        className="hero-camera-stage pointer-events-none absolute inset-[-8%] h-[116%] w-[116%] transition-transform duration-700 ease-out will-change-transform print:hidden"
        style={
          !motionEnabled
            ? { transform: "scale(1.02)" }
            : isClientQrView
              ? {
                  transform: `translate3d(${activeChapter.xPercent}%, ${activeChapter.yPercent}%, 0) scale(${activeChapter.scale})`,
                }
              : undefined
        }
      >
        <div className="hero-ptr-wrap relative h-full w-full will-change-transform">
          <Image
            src={heroImageSrc}
            alt={`${campaign.brandName} studio key visual`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-90 lg:object-[72%_center]"
          />
        </div>
      </div>

      {/* High-contrast directional obsidian scrims for crisp WCAG AAA readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B14] via-[#070B14]/82 to-[#070B14]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070B14]/65 via-transparent to-transparent"
      />

      {/* Subtle concentric golden focal reticle aligned over the studio visual */}
      <div
        aria-hidden="true"
        className="hero-scroll-ring pointer-events-none absolute right-[8%] top-[18%] hidden h-[340px] w-[340px] opacity-55 will-change-transform lg:block print:hidden"
      >
        <svg viewBox="0 0 340 340" className="hero-ptr-ring h-full w-full will-change-transform">
          <circle
            cx="170"
            cy="170"
            r="116"
            fill="none"
            stroke="rgba(198,168,125,0.34)"
            strokeDasharray="4 6"
          />
          <circle cx="170" cy="170" r="154" fill="none" stroke="rgba(244,239,230,0.12)" />
          <line x1="170" y1="6" x2="170" y2="26" stroke="rgba(198,168,125,0.5)" />
          <line x1="170" y1="314" x2="170" y2="334" stroke="rgba(198,168,125,0.5)" />
        </svg>
      </div>

      {/* Architectural vertical hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-8"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border-r border-[#F4EFE6]/[0.05] first:border-l" />
        ))}
      </div>

      {/* Drifting editorial watermark depth plane */}
      <div
        aria-hidden="true"
        className="hero-scroll-watermark pointer-events-none absolute -right-8 top-10 select-none font-serif text-[14vw] font-semibold leading-none tracking-tight text-[#F4EFE6]/[0.04] will-change-transform"
      >
        {campaign.brandName.split(" ")[0].toUpperCase()}
      </div>

      {/* Main Stage Grid */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between px-4 pb-8 pt-10 sm:px-8 sm:pt-14">
        <div className="flex justify-end">
          <div className="rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/75 px-2.5 py-1 font-mono text-[10px] text-[#9BA3B4] backdrop-blur-sm">
            {AI_LABEL}
          </div>
        </div>

        <div className="my-auto grid items-end gap-8 py-6 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            <div className="hero-stagger mb-4 flex flex-wrap items-center gap-3">
              <AgencyWordmark slug={agency.slug} name={agency.name} className="h-7 w-auto" />
              <span className="text-xs text-[#C6A87D]">
                · Propunere dedicată pentru {campaign.brandName}
              </span>
            </div>
            <h1 className="hero-stagger break-words font-serif text-[2.25rem] font-medium leading-[1.03] tracking-tight text-[#F4EFE6] sm:text-5xl lg:text-[3.85rem]">
              {campaign.brandName}: public nou, fără fani plătiți de două ori.
            </h1>
            <p className="hero-stagger mt-5 max-w-xl text-base leading-relaxed text-[#E2E4EA]/85 sm:text-lg">
              {heroLead}
            </p>

            <div className="hero-stagger mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) playSoftClickTone();
                  onJumpToBudget?.();
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#F4EFE6] px-6 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#070B14] transition-opacity hover:opacity-90"
              >
                Simulează bugetul live
              </button>
              <span className="font-mono text-xs tabular-nums text-[#D4A36A]">
                +{simulation.efficiencyGainPct}% reach unic față de selecția standard
              </span>
            </div>
          </div>

          {/* Right Translucent Obsidian Chapter HUD — stays crisp without blocking product */}
          <div className="hero-stagger min-w-0 lg:col-span-5">
            <div className="rounded-[2px] border border-[#F4EFE6]/20 bg-[#070B14]/78 p-4 backdrop-blur-md sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-[#F4EFE6]/12 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9BA3B4]">
                  Macro Focus · Capitol {activeChapter.code}
                </span>
                <div className="flex items-center gap-1.5">
                  {HERO_CHAPTERS.map((ch, idx) => {
                    const isActive = idx === activeChapterIdx;
                    return (
                      <button
                        key={ch.code}
                        type="button"
                        onClick={() => {
                          if (soundEnabled) playSoftClickTone();
                          setActiveChapterIdx(idx);
                        }}
                        aria-label={`Focalizează ${ch.label}`}
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                          isActive
                            ? "border-[#C6A87D] bg-[#C6A87D] font-semibold text-[#070B14]"
                            : "border-[#F4EFE6]/20 text-[#9BA3B4] hover:border-[#F4EFE6]/45 hover:text-[#F4EFE6]"
                        }`}
                      >
                        {ch.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3.5">
                <div className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#C6A87D]">
                  {activeChapter.label}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F4EFE6]/90">
                  {activeChapter.detail}
                </p>
              </div>

              {/* 3-segment progress bar */}
              <div className="mt-4 grid grid-cols-3 gap-1.5" aria-hidden="true">
                {HERO_CHAPTERS.map((ch, idx) => (
                  <div
                    key={ch.code}
                    className={`h-[2px] transition-colors duration-300 ${
                      idx <= activeChapterIdx ? "bg-[#C6A87D]" : "bg-[#F4EFE6]/15"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Solenne 1px Hairline KPI Strip anchored at base */}
        <div className="hero-stagger mt-6 grid grid-cols-2 border-y border-[#F4EFE6]/15 bg-[#070B14]/65 backdrop-blur-sm sm:grid-cols-4">
          <div className="border-b border-r border-[#F4EFE6]/15 py-4 pr-4 sm:border-b-0 sm:pl-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Reach Unic Estimat
            </div>
            <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              <AnimatedNumber value={simulation.optimizedUniqueReach} format={formatCompact} />
            </div>
          </div>
          <div className="border-b border-[#F4EFE6]/15 py-4 pl-4 sm:border-b-0 sm:border-r sm:pr-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Suprapunere Redusă
            </div>
            <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#D4A36A] sm:text-4xl">
              {Math.round(simulation.naiveOverlapPct * 100)}% →{" "}
              {Math.round(simulation.optimizedOverlapPct * 100)}%
            </div>
          </div>
          <div className="border-r border-[#F4EFE6]/15 py-4 pr-4 sm:pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Cost / Vizualizare
            </div>
            <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              <AnimatedNumber
                value={simulation.optimizedCpvEur}
                format={(n) => `${n.toFixed(3)} €`}
              />
            </div>
          </div>
          <div className="py-4 pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Safety Creatori
            </div>
            <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              {safetyScore}/100
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
