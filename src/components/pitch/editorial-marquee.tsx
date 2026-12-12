"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

interface EditorialMarqueeProps {
  agencyName: string;
  brandName: string;
  efficiencyGainPct: number;
  naiveOverlapPct: number;
  optimizedOverlapPct: number;
  motionEnabled: boolean;
}

export function EditorialMarquee({
  agencyName,
  brandName,
  efficiencyGainPct,
  naiveOverlapPct,
  optimizedOverlapPct,
  motionEnabled,
}: EditorialMarqueeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const items = [
    `${agencyName.toUpperCase()} × ${brandName.toUpperCase()}`,
    `PUBLIC NOU · +${efficiencyGainPct}% REACH UNIC`,
    `SUPRAPUNERE REDUSĂ ${Math.round(naiveOverlapPct * 100)}% → ${Math.round(optimizedOverlapPct * 100)}%`,
    "PRE-CHECK ANPC & CONCURENȚĂ 100%",
    "BRAND-SAFETY CREATORI VERIFICAT",
  ];

  useGSAP(
    () => {
      const track = trackRef.current;
      const root = containerRef.current;
      if (!track || !root || !motionEnabled) return;

      const tween = gsap.to(track, {
        xPercent: -50,
        duration: 28,
        ease: "none",
        repeat: -1,
      });

      const handleEnter = () => tween.pause();
      const handleLeave = () => tween.resume();
      root.addEventListener("pointerenter", handleEnter);
      root.addEventListener("pointerleave", handleLeave);

      return () => {
        root.removeEventListener("pointerenter", handleEnter);
        root.removeEventListener("pointerleave", handleLeave);
        tween.kill();
      };
    },
    { scope: containerRef, dependencies: [motionEnabled], revertOnUpdate: true },
  );

  const renderSequence = (keyPrefix: string) => (
    <div className="flex shrink-0 items-center gap-6 pr-6">
      {items.map((text, idx) => (
        <div key={`${keyPrefix}-${idx}`} className="flex items-center gap-6 whitespace-nowrap">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#F4EFE6]/90">
            {text}
          </span>
          <span aria-hidden="true" className="text-xs text-[#C6A87D]">
            ◆
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      aria-label="Metrici cheie campanie"
      className="relative w-full overflow-hidden border-y border-[#F4EFE6]/15 bg-[#070B14] py-3.5 text-[#F4EFE6] print:hidden"
    >
      <div ref={trackRef} className="flex w-max will-change-transform">
        {renderSequence("a")}
        {renderSequence("b")}
      </div>
    </div>
  );
}
