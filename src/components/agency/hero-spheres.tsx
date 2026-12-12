"use client";
/**
 * P4 · Hero audience visual (DESIGN.md v2 §5). three.js metaballs when WebGL is available,
 * the hand-written shader / Canvas 2D spheres otherwise. Click (or Enter) toggles naive ↔ optimised.
 */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { AudienceSpheres } from "./lusion-fx";

const AudienceScene = dynamic(() => import("./three/audience-scene"), { ssr: false });

function hasWebGl() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

function readBrand(el: HTMLElement | null) {
  if (!el) return "#2563EB";
  const v = getComputedStyle(el).getPropertyValue("--brand").trim();
  return v || "#2563EB";
}

type Captions = { naive: string; optimised: string; aria: string };
const AGENCY_CAPTIONS: Captions = { naive: "○ mix naiv", optimised: "● mix optimizat", aria: "Comută între mixul naiv și cel optimizat" };

/**
 * `minWidth`: only mount WebGL from this viewport width up (the creator portal keeps phones WebGL-free);
 * below it `fallback` is rendered instead (default: the shader / Canvas 2D spheres).
 */
export function HeroSpheres({
  naiveOverlap = 42,
  optimisedOverlap = 8,
  captions = AGENCY_CAPTIONS,
  minWidth,
  fallback,
}: {
  naiveOverlap?: number;
  optimisedOverlap?: number;
  captions?: Captions;
  minWidth?: number;
  fallback?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"pending" | "three" | "fallback">("pending");
  const [brand, setBrand] = useState("#2563EB");
  const [optimised, setOptimised] = useState(false);
  const lastClick = useRef(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = requestAnimationFrame(() => {
      setBrand(readBrand(ref.current));
      const wideEnough = !minWidth || window.matchMedia(`(min-width: ${minWidth}px)`).matches;
      setMode(!reduced && wideEnough && hasWebGl() ? "three" : "fallback");
    });
    return () => cancelAnimationFrame(id);
  }, [minWidth]);

  useEffect(() => {
    if (mode !== "three") return;
    const t = setInterval(() => {
      if (Date.now() - lastClick.current > 8000) setOptimised((o) => !o);
    }, 4200);
    return () => clearInterval(t);
  }, [mode]);

  if (mode === "fallback") return fallback !== undefined ? fallback : <AudienceSpheres />;
  if (mode === "pending" && fallback !== undefined && minWidth) return <div ref={ref}>{fallback}</div>;

  const toggle = () => {
    lastClick.current = Date.now();
    setOptimised((o) => !o);
  };
  const pad = (n: number) => String(Math.round(n)).padStart(2, "0");

  return (
    <div ref={ref} className="relative w-full max-w-[560px]">
      <div
        role="button"
        tabIndex={0}
        aria-label={captions.aria}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        }}
        className="relative aspect-square w-full cursor-pointer touch-none outline-none"
      >
        {mode === "three" && <AudienceScene brand={brand} optimised={optimised} />}
      </div>
      <div className="mt-2 flex items-center justify-between font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/60 uppercase">
        <span>{optimised ? captions.optimised : captions.naive} · click</span>
        <span className="tabular-nums">overlap {pad(optimised ? optimisedOverlap : naiveOverlap)}%</span>
      </div>
    </div>
  );
}
