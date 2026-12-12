"use client";
/**
 * P4 · Creator hero (DESIGN.md v2 "Studio Noir"): masked line reveal, rolling fee, and the audience spheres.
 * The three.js spheres mount only on desktop (≥1024 px, WebGL, no reduced motion); phones get light CSS orbs.
 */
import { useEffect, useState } from "react";
import { HeroSpheres } from "@/components/agency/hero-spheres";
import { LineReveal } from "@/components/agency/lusion-fx";
import { cn, formatCompact } from "@/lib/utils";

const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
const EASE = "cubic-bezier(.16,1,.3,1)";

const CREATOR_CAPTIONS = {
  naive: "○ același public, alți creatori",
  optimised: "● publicul tău, unic",
  aria: "Arată de ce ai fost ales: publicul tău nu se suprapune",
};

/** Fee rolls up from 0 (ease-out, ~1.2 s); static under prefers-reduced-motion. */
function RollingFee({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setN(to));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now() + 350;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / 1200));
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{new Intl.NumberFormat("ro-RO").format(n)}</>;
}

/** Phone / no-WebGL stand-in: three soft CSS spheres that drift (no canvas, no GPU loop). */
function CssOrbs() {
  const orbs = [
    { size: 120, x: "18%", y: "30%", bg: "radial-gradient(circle at 32% 28%, color-mix(in oklab, var(--brand), white 55%), var(--brand) 45%, color-mix(in oklab, var(--brand), black 70%))", d: 0 },
    { size: 74, x: "62%", y: "18%", bg: "radial-gradient(circle at 32% 28%, #ffffff, #c9ccd6 35%, #2a2c36)", d: 1.2 },
    { size: 58, x: "66%", y: "64%", bg: "radial-gradient(circle at 32% 28%, #4a4c58, #15161c 55%, #050507)", d: 2.1 },
  ];
  return (
    <div aria-hidden className="relative h-[180px] w-full lg:h-[320px]">
      {orbs.map((o, i) => (
        <span
          key={i}
          className="absolute rounded-full motion-safe:animate-[hs-float_7s_ease-in-out_infinite] lg:scale-[1.6]"
          style={{ width: o.size, height: o.size, left: o.x, top: o.y, background: o.bg, animationDelay: `${o.d}s`, boxShadow: "0 24px 60px -20px rgb(0 0 0 / 0.9)" }}
        />
      ))}
      <style>{"@keyframes hs-float{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-10px,0)}}"}</style>
    </div>
  );
}

export function CreatorHero({
  firstName,
  handle,
  followers,
  brandName,
  feeEur,
  ready,
  naiveOverlap = 42,
  optimisedOverlap = 8,
}: {
  firstName: string;
  handle: string;
  followers: number;
  brandName: string;
  feeEur: number;
  ready: boolean;
  /** campaign mix overlap in %, from matchSummary (defaults: the VOLTZ demo) */
  naiveOverlap?: number;
  optimisedOverlap?: number;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section
      className="relative grid grid-cols-1 items-center gap-6 overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0B0C10] px-5 pt-7 pb-6 lg:grid-cols-[1.2fr_1fr] lg:gap-10 lg:px-12 lg:pt-12 lg:pb-10"
      style={{ opacity: shown ? 1 : 0, transform: shown ? "none" : "translateY(24px)", transition: `opacity 700ms ${EASE}, transform 900ms ${EASE}` }}
    >
      <div className="flex flex-col gap-5 lg:gap-8">
        <p className={cn(label, "text-white/60")}>
          {handle} · {formatCompact(followers)} urmăritori
        </p>
        <h1 className="text-[clamp(38px,10vw,48px)] leading-[0.95] font-medium tracking-[-0.045em] lg:text-[clamp(56px,5.6vw,84px)]">
          <LineReveal
            afterIntro={false}
            lines={[`Salut, ${firstName}.`, "Ai o ofertă", <span key="l3" className="text-white/40">de la {brandName}.</span>]}
          />
        </h1>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-t border-white/10 pt-5">
          <div className="flex flex-col">
            <span className="text-[clamp(40px,11vw,56px)] leading-none font-medium tracking-[-0.04em] tabular-nums lg:text-[72px]">
              <RollingFee to={feeEur} /> <span className="text-white/40">€</span>
            </span>
            <span className={cn(label, "mt-1 text-white/60")}>suma ta</span>
          </div>
          <span
            className={cn(
              "mb-1 rounded-full border px-3 py-1 text-xs font-medium",
              ready ? "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]" : "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]",
            )}
          >
            {ready ? "Aprobat de brand · Poți filma" : "Așteptăm aprobarea brandului"}
          </span>
        </div>
      </div>
      <div className="hidden justify-center lg:flex">
        <HeroSpheres naiveOverlap={naiveOverlap} optimisedOverlap={optimisedOverlap} captions={CREATOR_CAPTIONS} minWidth={1024} fallback={<CssOrbs />} />
      </div>
    </section>
  );
}
