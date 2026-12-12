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
  onJumpToBudget?: () => void;
}

const HOTSPOTS = [
  {
    id: "anpc",
    x: "66%",
    y: "26%",
    label: "Pre-Check ANPC & Concurență",
    detail: "Niciun clip nu pleacă la postare fără marcaj #ad vizibil și verificare să nu apară branduri rivale în cadru.",
  },
  {
    id: "reach",
    x: "56%",
    y: "50%",
    label: "Public nou, zero dubluri",
    detail: "Combinăm nișe complementare (Muzică, Gaming, Fitness, Street) ca bugetul să ajungă la oameni diferiți, nu la aceiași fani.",
  },
  {
    id: "safety",
    x: "52%",
    y: "76%",
    label: "Brand-Safety Creatori",
    detail: "Fiecare creator din propunere are istoricul de postări verificat pentru ton, context și zero riscuri de imagine.",
  },
];

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

export function playSoftClickTone() {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
  onJumpToBudget,
}: PitchHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[1]);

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
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      gsap.from(".hero-stagger", {
        y: 16,
        opacity: 0,
        duration: 0.7,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "transform",
      });

      const scrollTriggerCfg = {
        trigger: containerRef.current,
        start: "top top",
        end: "bottom top",
        scrub: 0.6,
      };

      gsap.to(".hero-scroll-watermark", {
        x: -85,
        y: 40,
        ease: "none",
        scrollTrigger: scrollTriggerCfg,
      });

      gsap.to(".hero-scroll-copy", {
        y: -36,
        ease: "none",
        scrollTrigger: scrollTriggerCfg,
      });

      gsap.to(".hero-scroll-stage", {
        y: 28,
        ease: "none",
        scrollTrigger: scrollTriggerCfg,
      });

      gsap.fromTo(
        ".hero-scroll-photo",
        { scale: 1.18, yPercent: -6 },
        { scale: 1.0, yPercent: 10, ease: "none", scrollTrigger: scrollTriggerCfg },
      );

      gsap.to(".hero-scroll-ring", {
        rotation: 42,
        y: -42,
        ease: "none",
        scrollTrigger: scrollTriggerCfg,
      });

      gsap.to(".hero-scroll-hud", {
        y: -18,
        ease: "none",
        scrollTrigger: scrollTriggerCfg,
      });

      const handleMove = (e: PointerEvent) => {
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        gsap.to(".hero-tilt-card", {
          rotateY: nx * 9,
          rotateX: ny * -7,
          transformPerspective: 1100,
          duration: 0.55,
          ease: "power2.out",
        });
        gsap.to(".hero-ptr-photo", { x: nx * -16, y: ny * -10, duration: 0.6, ease: "power2.out" });
        gsap.to(".hero-ptr-ring", { x: nx * 20, y: ny * 14, duration: 0.6, ease: "power2.out" });
      };

      const handleLeave = () => {
        gsap.to(".hero-tilt-card", {
          rotateX: 0,
          rotateY: 0,
          duration: 0.6,
          ease: "power2.out",
        });
        gsap.to(".hero-ptr-photo", { x: 0, y: 0, duration: 0.6, ease: "power2.out" });
        gsap.to(".hero-ptr-ring", { x: 0, y: 0, duration: 0.6, ease: "power2.out" });
      };

      const node = containerRef.current;
      node?.addEventListener("pointermove", handleMove);
      node?.addEventListener("pointerleave", handleLeave);
      return () => {
        node?.removeEventListener("pointermove", handleMove);
        node?.removeEventListener("pointerleave", handleLeave);
      };
    },
    { scope: containerRef },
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

  return (
    <section
      id="pitch-hero"
      ref={containerRef}
      className="relative overflow-hidden bg-[#070B14] text-[#F4EFE6] print:break-inside-avoid"
    >
      {/* Subtle SVG film-grain texture binding photography + typography */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.03]">
        <filter id="pitch-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#pitch-grain)" />
      </svg>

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
        className="hero-scroll-watermark pointer-events-none absolute -right-8 top-6 select-none font-serif text-[14vw] font-semibold leading-none tracking-tight text-[#F4EFE6]/[0.03]"
      >
        {campaign.brandName.split(" ")[0].toUpperCase()}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-8 sm:pt-14">
        {/* 2-Column Editorial Hero + Interactive Product Stage */}
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="hero-scroll-copy min-w-0 lg:col-span-6">
            <div className="hero-stagger mb-4 flex flex-wrap items-center gap-3">
              <AgencyWordmark slug={agency.slug} name={agency.name} className="h-7 w-auto" />
              <span className="text-xs text-[#C6A87D]">
                · Propunere dedicată pentru {campaign.brandName}
              </span>
            </div>
            <h1 className="hero-stagger break-words font-serif text-[2.15rem] font-medium leading-[1.04] tracking-tight text-[#F4EFE6] sm:text-5xl lg:text-6xl">
              {campaign.brandName}: public nou, fără fani plătiți de două ori.
            </h1>
            <p className="hero-stagger mt-5 max-w-xl text-base leading-relaxed text-[#9BA3B4] sm:text-lg">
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

          {/* 2.5D Layered Bespoke Studio Visual + Grounded Hotspots */}
          <div className="hero-stagger hero-scroll-stage min-w-0 lg:col-span-6">
            <div className="hero-tilt-card relative aspect-[16/10] w-full overflow-hidden rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14] will-change-transform">
              <div className="hero-scroll-photo pointer-events-none absolute inset-[-10%] h-[120%] w-[120%] will-change-transform">
                <Image
                  src={heroImageSrc}
                  alt={`${campaign.brandName} studio key visual`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="hero-ptr-photo object-cover object-center opacity-95 will-change-transform"
                />
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/25 to-transparent"
              />

              <div className="hero-scroll-ring pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform">
                <svg
                  viewBox="0 0 360 225"
                  className="hero-ptr-ring h-full w-full opacity-55 will-change-transform"
                  aria-hidden="true"
                >
                  <circle cx="215" cy="112" r="84" fill="none" stroke="rgba(198,168,125,0.34)" strokeDasharray="3 5" />
                  <circle cx="215" cy="112" r="106" fill="none" stroke="rgba(244,239,230,0.12)" />
                </svg>
              </div>

              {/* Subtle Art. 9.2 EU AI Act credit */}
              <div className="absolute right-3 top-3 rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/75 px-2 py-0.5 font-mono text-[10px] text-[#9BA3B4] backdrop-blur-sm">
                {AI_LABEL}
              </div>

              {/* Grounded pulsing hotspots on the product */}
              {HOTSPOTS.map((spot) => {
                const isActive = activeSpot.id === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => {
                      if (soundEnabled) playSoftClickTone();
                      setActiveSpot(spot);
                    }}
                    style={{ left: spot.x, top: spot.y }}
                    aria-label={spot.label}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 p-2"
                  >
                    <span
                      className={`block size-3.5 rounded-full border transition-transform ${
                        isActive
                          ? "scale-125 border-[#F4EFE6] bg-[#C6A87D] shadow-[0_0_0_6px_rgba(198,168,125,0.24)]"
                          : "border-[#F4EFE6]/80 bg-[#070B14]/80 group-hover:scale-110"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active hotspot callout cleanly anchored below visual so product stays 100% unobstructed */}
            <div className="hero-scroll-hud mt-3 rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322]/90 px-4 py-3 will-change-transform">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#C6A87D]">
                  {activeSpot.label}
                </span>
                <span className="font-mono text-[10px] text-[#9BA3B4]">
                  {HOTSPOTS.findIndex((s) => s.id === activeSpot.id) + 1}/{HOTSPOTS.length} · click pe puncte
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-[#F4EFE6]/90">
                {activeSpot.detail}
              </p>
            </div>
          </div>
        </div>

        {/* Solenne 1px Hairline KPI Strip */}
        <div className="hero-stagger mt-12 grid grid-cols-2 border-y border-[#F4EFE6]/15 sm:grid-cols-4">
          <div className="border-b border-r border-[#F4EFE6]/15 py-5 pr-4 sm:border-b-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Reach Unic Estimat
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              <AnimatedNumber value={simulation.optimizedUniqueReach} format={formatCompact} />
            </div>
          </div>
          <div className="border-b border-[#F4EFE6]/15 py-5 pl-4 sm:border-b-0 sm:border-r sm:pr-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Suprapunere Redusă
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#D4A36A] sm:text-4xl">
              {Math.round(simulation.naiveOverlapPct * 100)}% → {Math.round(simulation.optimizedOverlapPct * 100)}%
            </div>
          </div>
          <div className="border-r border-[#F4EFE6]/15 py-5 pr-4 sm:pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Cost / Vizualizare
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              <AnimatedNumber
                value={simulation.optimizedCpvEur}
                format={(n) => `${n.toFixed(3)} €`}
              />
            </div>
          </div>
          <div className="py-5 pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
              Safety Creatori
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              {safetyScore}/100
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
