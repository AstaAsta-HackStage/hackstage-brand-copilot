"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ShieldCheck, Sparkles, Volume2, VolumeX } from "lucide-react";
import type { AgencyTenant, CampaignDetail } from "@/types/schema";
import { AI_LABEL } from "@/types/schema";
import type { BudgetSimulation } from "./pitch-fallback-data";

gsap.registerPlugin(useGSAP);

interface PitchHeroProps {
  campaign: CampaignDetail;
  agency: AgencyTenant;
  simulation: BudgetSimulation;
  onJumpToBudget?: () => void;
}

const HOTSPOTS = [
  {
    id: "reach",
    x: "24%",
    y: "34%",
    label: "Audiență unică fără dubluri",
    detail: "Optimizare matematică pe 4 nișe complementare (Music, Gaming, Fitness, Street)",
  },
  {
    id: "anpc",
    x: "70%",
    y: "28%",
    label: "Pre-Check ANPC & Concurență",
    detail: "Fiecare clip trece prin audit multimodal Gemini înainte să ajungă în Delivery Room",
  },
  {
    id: "risk",
    x: "56%",
    y: "62%",
    label: "Brand Safety Verificat",
    detail: "Verificare live Exa AI pe știri publice și ton aliniat cu artiștii agenției",
  },
];

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

function playSoftClickTone() {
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
    // Ignore autoplay blocks
  }
}

export function PitchHero({ campaign, agency, simulation, onJumpToBudget }: PitchHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const isLumina =
    campaign.pitchSlug?.includes("lumina") ||
    campaign.brandName.toLowerCase().includes("lumina");
  const heroImageSrc = isLumina ? "/assets/lumina-hero.jpg" : "/assets/voltz-hero.jpg";

  useGSAP(
    () => {
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      gsap.from(".hero-stagger", {
        y: 18,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });

      const handleMove = (e: PointerEvent) => {
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        gsap.to(".hero-layer-back", { x: nx * -14, y: ny * -10, duration: 0.6, ease: "power2.out" });
        gsap.to(".hero-layer-front", { x: nx * 16, y: ny * 12, duration: 0.6, ease: "power2.out" });
      };

      const node = containerRef.current;
      node?.addEventListener("pointermove", handleMove);
      return () => node?.removeEventListener("pointermove", handleMove);
    },
    { scope: containerRef },
  );

  const brief = campaign.brief;
  const safetyScore = campaign.risk ? Math.max(0, 100 - campaign.risk.score) : 94;

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden bg-[#070B14] text-[#F4EFE6]"
    >
      {/* Subtle SVG film-grain texture binding 2.5D stage + typography */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.035]"
      >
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
          <div key={i} className="border-r border-[#F4EFE6]/[0.06] first:border-l" />
        ))}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-8 sm:pt-14">
        {/* Top agency x brand lockup */}
        <div className="hero-stagger mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#F4EFE6]/15 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="inline-block size-2.5 rounded-full"
              style={{ backgroundColor: agency.primaryColor || "#2563EB" }}
            />
            <span className="font-mono text-xs uppercase tracking-[0.12em] text-[#C6A87D]">
              {agency.name} × {campaign.brandName}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.08em] text-[#9BA3B4]">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playSoftClickTone();
              }}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#F4EFE6]/15 px-2.5 py-1 text-[10px] hover:text-[#F4EFE6]"
            >
              {soundEnabled ? <Volume2 className="size-3 text-[#C6A87D]" /> : <VolumeX className="size-3" />}
              <span>SOUND</span>
            </button>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-[#C6A87D]" />
              Propunere confidențială
            </span>
          </div>
        </div>

        {/* 2-Column Editorial Hero + Interactive 2.5D Campaign Product Stage */}
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-6">
            <p className="hero-stagger mb-3 font-mono text-xs uppercase tracking-[0.14em] text-[#C6A87D]">
              {brief?.industry ?? "Campanie Creators & Artiști"}
            </p>
            <h1 className="hero-stagger break-words font-serif text-[2rem] font-medium leading-[1.06] tracking-tight text-[#F4EFE6] sm:text-5xl lg:text-6xl">
              {campaign.brandName}: impact real fără audiență dublată.
            </h1>
            <p className="hero-stagger mt-4 max-w-xl text-sm leading-relaxed text-[#9BA3B4] sm:mt-5 sm:text-lg">
              {brief?.objective ??
                "Selecție semantică și optimizare matematică de portofoliu pentru a atinge cât mai mulți oameni unici din bugetul campaniei."}
            </p>

            <div className="hero-stagger mt-6 flex flex-wrap items-center gap-4 sm:mt-7">
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) playSoftClickTone();
                  onJumpToBudget?.();
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#F4EFE6] px-6 py-3 font-mono text-xs font-medium uppercase tracking-[0.1em] text-[#070B14] transition-opacity hover:opacity-90"
              >
                Simulează bugetul live
              </button>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9BA3B4]">
                <Sparkles className="size-3.5 shrink-0 text-[#D4A36A]" />
                +{simulation.efficiencyGainPct}% reach unic față de selecția naivă
              </span>
            </div>
          </div>

          {/* 2.5D Layered Bespoke Studio Visual + Interactive Solenne Hotspots */}
          <div className="hero-stagger min-w-0 lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]">
              {/* Back parallax studio render */}
              <img
                src={heroImageSrc}
                alt={`${campaign.brandName} editorial studio key visual`}
                className="hero-layer-back absolute inset-[-4%] h-[108%] w-[108%] object-cover object-center opacity-90"
              />

              {/* Dark gradient vignette for razor-sharp callout contrast */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/30 to-transparent"
              />

              {/* Mid orbital frame layer */}
              <svg
                viewBox="0 0 360 225"
                className="hero-layer-front pointer-events-none relative h-full w-full opacity-55"
                aria-hidden="true"
              >
                <circle cx="220" cy="110" r="82" fill="none" stroke="rgba(198,168,125,0.28)" strokeDasharray="3 5" />
                <circle cx="220" cy="110" r="48" fill="none" stroke="rgba(244,239,230,0.22)" />
              </svg>

              {/* Art. 9.2 EU AI Act credit pill */}
              <div className="absolute right-3 top-3 rounded-full border border-[#F4EFE6]/15 bg-[#070B14]/75 px-2.5 py-0.5 font-mono text-[10px] text-[#9BA3B4] backdrop-blur-sm">
                Visual · {AI_LABEL}
              </div>

              {/* Interactive Solenne-style pulsing hotspots */}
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
                          ? "scale-125 border-[#F4EFE6] bg-[#C6A87D] shadow-[0_0_0_6px_rgba(198,168,125,0.25)]"
                          : "border-[#F4EFE6]/80 bg-[#070B14]/80 group-hover:scale-110"
                      }`}
                    />
                  </button>
                );
              })}

              {/* Floating active callout anchored bottom */}
              <div className="absolute inset-x-3.5 bottom-3.5 rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/90 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#C6A87D]">
                  {activeSpot.label}
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[#F4EFE6]/90">
                  {activeSpot.detail}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Solenne-inspired 1px Hairline KPI Strip */}
        <div className="hero-stagger mt-12 grid grid-cols-2 border-y border-[#F4EFE6]/15 sm:grid-cols-4">
          <div className="border-b border-r border-[#F4EFE6]/15 py-5 pr-4 sm:border-b-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA3B4]">
              Reach Unic Estimat
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              {formatCompact(simulation.optimizedUniqueReach)}
            </div>
          </div>
          <div className="border-b border-[#F4EFE6]/15 py-5 pl-4 sm:border-b-0 sm:border-r sm:pr-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA3B4]">
              Suprapunere Redusă
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#D4A36A] sm:text-4xl">
              {Math.round(simulation.naiveOverlapPct * 100)}% → {Math.round(simulation.optimizedOverlapPct * 100)}%
            </div>
          </div>
          <div className="border-r border-[#F4EFE6]/15 py-5 pr-4 sm:pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA3B4]">
              Cost / Vizualizare Unică
            </div>
            <div className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-[#F4EFE6] sm:text-4xl">
              {simulation.optimizedCpvEur.toFixed(3)} €
            </div>
          </div>
          <div className="py-5 pl-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA3B4]">
              Brand Safety &amp; Exa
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
