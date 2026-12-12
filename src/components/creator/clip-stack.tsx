"use client";
/**
 * P4 · Creator hero visual (DESIGN.md v2 §5): the creator's own clip ideas as a fanned stack of 9:16 cards in
 * CSS 3D. The front card is "pre-checked": a scan line runs down it and the three checks the AI does before the
 * agency sees a clip (#ad, rivals, brief message) tick in one after another; then the next idea comes to the front.
 * Pure CSS + React state (no canvas, no WebGL), pointer tilt on desktop, static under prefers-reduced-motion.
 */
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AI_LABEL, type TikTokConcept } from "@/types/schema";
import { cn } from "@/lib/utils";
import { Swap } from "./swap";

const mono = "font-[family-name:var(--font-ls-mono)] tabular-nums";
const EASE = "cubic-bezier(.16,1,.3,1)";
const CYCLE_MS = 4600;
const CHECKS = ["#ad vizibil din prima secundă", "Fără produse rivale în cadru", "Mesajul din brief, spus clar"];

/** Pose of a card by its place behind the front one (0 = front). */
function pose(slot: number) {
  if (slot === 0) return { t: "translate3d(0,0,60px) rotateZ(0deg) scale(1)", o: 1, z: 30 };
  if (slot === 1) return { t: "translate3d(104px,18px,0) rotateZ(9deg) rotateY(-14deg) scale(0.9)", o: 0.75, z: 20 };
  return { t: "translate3d(-104px,26px,-40px) rotateZ(-9deg) rotateY(14deg) scale(0.84)", o: 0.5, z: 10 };
}

export function ClipStack({ concepts, brandName }: { concepts: TikTokConcept[]; brandName: string }) {
  const ideas = concepts.slice(0, 3);
  const n = Math.max(ideas.length, 1);
  const [front, setFront] = useState(0);
  const [ticks, setTicks] = useState(0); // how many checks are ticked on the front card
  const [still, setStill] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const lastClick = useRef(0);
  // another creator picked: same cards, new text, cycle restarts from the first idea
  const sig = ideas.map((c) => c.id).join("|");
  const [prevSig, setPrevSig] = useState(sig);
  if (sig !== prevSig) {
    setPrevSig(sig);
    setFront(0);
    setTicks(still ? CHECKS.length : 0);
  }

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = requestAnimationFrame(() => {
      setStill(reduced);
      if (reduced) setTicks(CHECKS.length);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // tick the checks in, then bring the next idea forward
  useEffect(() => {
    if (still) return;
    const timers = CHECKS.map((_, i) => setTimeout(() => setTicks(i + 1), 900 + i * 700));
    const next = setTimeout(() => {
      if (Date.now() - lastClick.current < 6000) return;
      setTicks(0);
      setFront((f) => (f + 1) % n);
    }, CYCLE_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(next);
    };
  }, [front, n, still, sig]);

  const advance = () => {
    lastClick.current = Date.now();
    setTicks(0);
    setFront((f) => (f + 1) % n);
  };

  return (
    <div className="flex w-full max-w-[460px] flex-col items-center gap-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Următoarea idee"
        onClick={advance}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            advance();
          }
        }}
        onPointerMove={(e) => {
          if (still) return;
          const r = e.currentTarget.getBoundingClientRect();
          setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 });
        }}
        onPointerLeave={() => setTilt({ x: 0, y: 0 })}
        className="relative flex h-[460px] w-full cursor-pointer items-center justify-center outline-none [perspective:1200px]"
      >
        <div
          className="relative h-[420px] w-[250px] [transform-style:preserve-3d]"
          style={{ transform: `rotateX(${-tilt.y * 6}deg) rotateY(${tilt.x * 10}deg)`, transition: `transform 600ms ${EASE}` }}
        >
          {(ideas.length ? ideas : [null]).map((c, i) => {
            const slot = (i - front + n) % n;
            const p = pose(slot);
            const isFront = slot === 0;
            return (
              <article
                key={i}
                aria-hidden={!isFront}
                className="absolute inset-0 flex flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(160deg,#1B1C24_0%,#0B0C10_55%,#050507_100%)] p-5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]"
                style={{ transform: p.t, opacity: p.o, zIndex: p.z, transition: `transform 900ms ${EASE}, opacity 700ms ${EASE}` }}
              >
                {/* soft brand glow, top-right */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full opacity-40 blur-3xl"
                  style={{ background: "var(--brand)" }}
                />
                <div className={cn(mono, "relative flex items-center justify-between text-[11px] text-white/55 uppercase")}>
                  <span>({String(i + 1).padStart(2, "0")}) · 0–3 s</span>
                  <span>9:16</span>
                </div>

                <Swap k={c?.id ?? "none"} className="relative mt-5 block">
                  <p className="line-clamp-5 text-[21px] leading-[1.15] font-medium tracking-[-0.02em] text-white">
                    {c ? `„${c.hook0to3s}”` : `Ideea ta pentru ${brandName}`}
                  </p>
                  <p className="mt-2 line-clamp-1 text-[13px] text-white/55">{c?.title}</p>
                </Swap>

                <ul className="relative mt-auto flex flex-col gap-1.5">
                  {CHECKS.map((label, k) => {
                    const on = isFront && ticks > k;
                    return (
                      <li
                        key={label}
                        className={cn(
                          "flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-[12px] transition-all duration-500",
                          on ? "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]" : "border-white/10 bg-white/[0.03] text-white/40",
                        )}
                        style={{ transform: on ? "none" : "translateY(4px)" }}
                      >
                        <span className={cn("grid size-4 place-items-center rounded-full", on ? "bg-[#16A34A] text-black" : "bg-white/10")}>
                          {on && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        {label}
                      </li>
                    );
                  })}
                </ul>

                {/* timeline + scan line on the front card */}
                <div className="relative mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-white"
                    style={{ width: isFront ? `${(ticks / CHECKS.length) * 100}%` : "0%", transition: `width 650ms ${EASE}` }}
                  />
                </div>
                {isFront && !still && ticks < CHECKS.length && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 h-16 animate-[hs-scan_2.2s_linear_infinite] bg-[linear-gradient(180deg,transparent,color-mix(in_oklab,var(--brand),transparent_70%),transparent)]"
                  />
                )}
              </article>
            );
          })}
        </div>
        <style>{"@keyframes hs-scan{0%{top:-64px}100%{top:100%}}"}</style>
      </div>

      <div className={cn(mono, "flex w-full items-center justify-between text-[11px] tracking-[0.04em] text-white/60 uppercase")}>
        <span>
          {ticks >= CHECKS.length ? "● verificat · gata de filmat" : "○ verificăm ideea…"} · click
        </span>
        <span>
          idee {String(front + 1).padStart(2, "0")}/{String(n).padStart(2, "0")}
        </span>
      </div>
      <span className="self-start rounded-full bg-[#15161C] px-3 py-1 text-[11px] text-white/55">{AI_LABEL}</span>
    </div>
  );
}
