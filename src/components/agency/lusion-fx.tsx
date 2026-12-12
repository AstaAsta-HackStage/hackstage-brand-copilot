"use client";
/**
 * MOCKUP (branch p4-lusion-mockup): lusion.co-inspired effects without WebGL (DESIGN.md: zero 3D).
 * - AudienceBubbles: glossy "3D" spheres (CSS radial gradients) = creator audiences. They start overlapping,
 *   then drift apart as the mix is optimised. They follow the pointer a little.
 * - RollingCounter: the odometer counter Lusion shows while loading, here for unique reach.
 */
import { useEffect, useRef, useState } from "react";

const BUBBLES = [
  { size: 190, naive: [44, 40], opt: [22, 30], tone: "brand" },
  { size: 150, naive: [56, 50], opt: [70, 22], tone: "slate" },
  { size: 120, naive: [48, 60], opt: [40, 74], tone: "pearl" },
  { size: 96, naive: [60, 36], opt: [78, 66], tone: "brand" },
  { size: 70, naive: [40, 52], opt: [56, 50], tone: "pearl" },
] as const;

const TONE: Record<(typeof BUBBLES)[number]["tone"], string> = {
  // glossy sphere: highlight, body, rim shadow
  brand:
    "radial-gradient(circle at 32% 28%, #ffffff 0%, color-mix(in oklab, var(--brand) 35%, white) 14%, var(--brand) 48%, color-mix(in oklab, var(--brand) 55%, black) 100%)",
  slate: "radial-gradient(circle at 32% 28%, #ffffff 0%, #8D93A8 16%, #2B2E3A 62%, #0F1016 100%)",
  pearl: "radial-gradient(circle at 32% 28%, #ffffff 0%, #F4F5FB 22%, #C9CDDC 64%, #8F95AA 100%)",
};

export function AudienceBubbles() {
  const [optimised, setOptimised] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setOptimised((o) => !o), 3400);
    return () => clearInterval(t);
  }, []);

  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        setTilt({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 });
      }}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative aspect-square w-full max-w-[460px]"
    >
      {BUBBLES.map((b, i) => {
        const [x, y] = optimised ? b.opt : b.naive;
        const depth = (i + 1) * 6;
        return (
          <span
            key={i}
            className="absolute rounded-full shadow-[0_30px_60px_-20px_rgba(43,46,58,0.45)] transition-[left,top] duration-[1400ms] ease-[cubic-bezier(.2,.9,.2,1)]"
            style={{
              width: `clamp(${b.size * 0.55}px, ${b.size / 4.6}%, ${b.size}px)`,
              aspectRatio: "1",
              left: `${x}%`,
              top: `${y}%`,
              translate: `calc(-50% + ${tilt.x * depth}px) calc(-50% + ${tilt.y * depth}px)`,
              background: TONE[b.tone],
              mixBlendMode: optimised ? "normal" : "multiply",
              opacity: optimised ? 1 : 0.88,
            }}
          />
        );
      })}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-[#2B2E3A]/70 uppercase">
        <span>{optimised ? "● mix optimizat" : "○ mix naiv"}</span>
        <span className="tabular-nums">overlap {optimised ? "08" : "42"}%</span>
      </div>
    </div>
  );
}

export function RollingCounter({ to, label }: { to: number; label: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1800);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return (
    <div className="flex flex-col">
      <span className="text-[clamp(48px,6vw,88px)] leading-none font-medium tracking-[-0.04em] tabular-nums">
        {String(n).padStart(3, "0")}
      </span>
      <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-[#2B2E3A]/60 uppercase">{label}</span>
    </div>
  );
}
