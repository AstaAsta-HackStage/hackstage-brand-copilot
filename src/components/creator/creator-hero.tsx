"use client";
/**
 * P4 · Creator hero (DESIGN.md v2 "Studio Noir"): masked line reveal, rolling fee, and — on desktop — the creator's
 * own clip ideas as an animated 9:16 card stack (ClipStack, CSS 3D). Deliberately not the agency's spheres.
 */
import { useEffect, useRef, useState } from "react";
import { LineReveal } from "@/components/agency/lusion-fx";
import { cn, formatCompact } from "@/lib/utils";
import type { TikTokConcept } from "@/types/schema";
import { ClipStack } from "./clip-stack";
import { SWAP_CSS, Swap } from "./swap";

const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
const EASE = "cubic-bezier(.16,1,.3,1)";

/** Fee rolls up from 0 on load, then from the current value to the new one (ease-out); static under reduced motion. */
function RollingFee({ to }: { to: number }) {
  const [n, setN] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setN((cur.current = to)));
      return () => cancelAnimationFrame(id);
    }
    const from = cur.current;
    const start = performance.now() + (from === 0 ? 350 : 0);
    const dur = from === 0 ? 1200 : 700;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / dur));
      cur.current = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      setN(cur.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{new Intl.NumberFormat("ro-RO").format(n)}</>;
}

export function CreatorHero({
  firstName,
  handle,
  followers,
  brandName,
  feeEur,
  pill,
  concepts,
  accepted = false,
}: {
  firstName: string;
  handle: string;
  followers: number;
  brandName: string;
  feeEur: number;
  pill: { text: string; tone: "ok" | "warn" | "bad" };
  concepts: TikTokConcept[];
  /** The creator already accepted: "Lucrezi cu VOLTZ" instead of "Ai o ofertă de la VOLTZ". */
  accepted?: boolean;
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
        <p className={cn(label, "overflow-hidden text-white/60")}>
          <Swap k={handle} className="block">
            {handle} · {formatCompact(followers)} urmăritori
          </Swap>
        </p>
        <h1 className="text-[clamp(38px,10vw,48px)] leading-[0.95] font-medium tracking-[-0.045em] lg:text-[clamp(56px,5.6vw,84px)]">
          <LineReveal
            afterIntro={false}
            lines={[
              <Swap key="l1" k={firstName} className="block">
                Salut, {firstName}.
              </Swap>,
              <Swap key="l2" k={accepted ? "a" : "o"} className="block">
                {accepted ? "Lucrezi cu" : "Ai o ofertă"}
              </Swap>,
              <span key="l3" className="text-white/40">{accepted ? `${brandName}.` : `de la ${brandName}.`}</span>,
            ]}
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
              pill.tone === "ok"
                ? "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]"
                : pill.tone === "bad"
                  ? "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]"
                  : "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]",
            )}
          >
            <Swap k={pill.text}>{pill.text}</Swap>
          </span>
        </div>
      </div>
      <style>{SWAP_CSS}</style>
      <div className="hidden justify-center lg:flex">
        <ClipStack concepts={concepts} brandName={brandName} />
      </div>
    </section>
  );
}
