"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ShieldCheck, Sparkles } from "lucide-react";
import type { AgencyTenant, CampaignDetail } from "@/types/schema";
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
    x: "26%",
    y: "34%",
    label: "Audiență unică fără dubluri",
    detail: "Optimizare matematică pe 4 nișe complementare (Music, Gaming, Fitness, Street)",
  },
  {
    id: "anpc",
    x: "68%",
    y: "28%",
    label: "Pre-Check ANPC & Concurență",
    detail: "Fiecare clip trece prin audit multimodal Gemini înainte să ajungă în Delivery Room",
  },
  {
    id: "risk",
    x: "52%",
    y: "66%",
    label: "Brand Safety Verificat",
    detail: "Verificare live Exa AI pe știri publice și ton aliniat cu artiștii agenției",
  },
];

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(num);
}

export function PitchHero({ campaign, agency, simulation, onJumpToBudget }: PitchHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);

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
        gsap.to(".hero-layer-front", { x: nx * 18, y: ny * 12, duration: 0.6, ease: "power2.out" });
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
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#9BA3B4]">
            <ShieldCheck className="size-3.5 text-[#C6A87D]" />
            <span>Propunere confidențială · White-Label Pitch</span>
          </div>
        </div>

        {/* 2-Column Editorial Hero + Interactive 2.5D Hotspot Stage */}
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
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
                onClick={onJumpToBudget}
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

          {/* 2.5D Layered Stage with Spatial Interactive Hotspots (Zero heavy WebGL) */}
          <div className="hero-stagger min-w-0 lg:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322] p-5">
              {/* Back depth plane */}
              <div
                aria-hidden="true"
                className="hero-layer-back absolute inset-4 rounded-[2px] border border-[#C6A87D]/25 bg-[radial-gradient(circle_at_30%_30%,rgba(198,168,125,0.18),transparent_62%)]"
              />
              {/* Mid vector orbital architecture */}
              <svg
                viewBox="0 0 360 260"
                className="hero-layer-front relative h-full w-full"
                aria-label="Harta arhitecturală a campaniei"
              >
                <circle cx="180" cy="130" r="92" fill="none" stroke="rgba(244,239,230,0.12)" strokeDasharray="3 5" />
                <circle cx="180" cy="130" r="56" fill="none" stroke="rgba(198,168,125,0.3)" />
                <line x1="94" y1="88" x2="180" y2="130" stroke="rgba(244,239,230,0.22)" />
                <line x1="245" y1="74" x2="180" y2="130" stroke="rgba(244,239,230,0.22)" />
                <line x1="187" y1="172" x2="180" y2="130" stroke="rgba(198,168,125,0.45)" />
                <text
                  x="180"
                  y="134"
                  textAnchor="middle"
                  fill="#F4EFE6"
                  fontSize="12"
                  fontFamily="monospace"
                  letterSpacing="2"
                >
                  {campaign.brandName.split(" ")[0].toUpperCase()}
                </text>
              </svg>

              {/* Interactive Solenne-style pulsing hotspots */}
              {HOTSPOTS.map((spot) => {
                const isActive = activeSpot.id === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setActiveSpot(spot)}
                    style={{ left: spot.x, top: spot.y }}
                    aria-label={spot.label}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 p-2"
                  >
                    <span
                      className={`block size-3.5 rounded-full border transition-transform ${
                        isActive
                          ? "scale-125 border-[#F4EFE6] bg-[#C6A87D] shadow-[0_0_0_6px_rgba(198,168,125,0.22)]"
                          : "border-[#F4EFE6]/70 bg-[#070B14] group-hover:scale-110"
                      }`}
                    />
                  </button>
                );
              })}

              {/* Floating active callout anchored bottom */}
              <div className="absolute inset-x-4 bottom-4 rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/90 px-3.5 py-2.5 backdrop-blur-sm">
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
