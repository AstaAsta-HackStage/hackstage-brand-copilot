"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatedNumber } from "./animated-number";
import type { BudgetSimulation } from "./pitch-fallback-data";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface BudgetSimulatorProps {
  budget: number;
  recommendedBudget?: number;
  onBudgetChange: (nextBudget: number) => void;
  simulation: BudgetSimulation;
  accentColor: string;
  motionEnabled?: boolean;
}

export function BudgetSimulator({
  budget,
  recommendedBudget = 15000,
  onBudgetChange,
  simulation,
  accentColor,
  motionEnabled = true,
}: BudgetSimulatorProps) {
  const chartData = [
    {
      name: "Selecție standard",
      reach: Math.round(simulation.naiveReach / 1000),
      isOpt: false,
    },
    {
      name: "Mix optimizat AI",
      reach: Math.round(simulation.optimizedUniqueReach / 1000),
      isOpt: true,
    },
  ];

  const savedCpvPct = Math.max(
    18,
    Math.round(
      ((simulation.naiveCpvEur - simulation.optimizedCpvEur) /
        Math.max(0.001, simulation.naiveCpvEur)) *
        100,
    ),
  );

  const presets =
    recommendedBudget <= 10000
      ? [
          { label: "Test", value: 6000 },
          { label: "Recomandat", value: recommendedBudget },
          { label: "Scale", value: 16000 },
        ]
      : [
          { label: "Test", value: 9000 },
          { label: "Recomandat", value: recommendedBudget },
          { label: "Scale", value: 22000 },
        ];

  const sectionRef = useRef<HTMLElement>(null);
  const optSpread = Math.min(18, Math.max(8, Math.round(18 - simulation.optimizedOverlapPct * 40)));

  useGSAP(
    () => {
      if (!motionEnabled) {
        return;
      }
      gsap.from("[data-venn-left]", {
        attr: { cx: 48 },
        duration: 0.9,
        ease: "power2.out",
        scrollTrigger: { trigger: sectionRef.current, start: "top 82%", once: true },
      });
      gsap.from("[data-venn-right]", {
        attr: { cx: 72 },
        duration: 0.9,
        ease: "power2.out",
        scrollTrigger: { trigger: sectionRef.current, start: "top 82%", once: true },
      });
    },
    { scope: sectionRef, dependencies: [motionEnabled], revertOnUpdate: true },
  );

  return (
    <section
      id="budget-simulator"
      ref={sectionRef}
      data-reveal
      className="border-b border-white/[0.08] bg-black py-20 text-white print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Simulează bugetul
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Ajustează suma și vezi mixul optim de creatori în timp real.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
              Simulator buget ……… (02)
            </span>
            <div className="text-4xl font-medium tabular-nums tracking-[-0.03em] text-white">
              <AnimatedNumber
                value={budget}
                format={(n) => `${Math.round(n).toLocaleString("ro-RO")} €`}
              />
            </div>
          </div>
        </div>

        {/* Studio Noir Slider Card */}
        <div className="mt-8 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {presets.map((preset) => {
                const isActive = budget === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onBudgetChange(preset.value)}
                    className={`min-h-[40px] rounded-full px-4 py-2 font-mono text-xs tabular-nums transition-colors ${
                      isActive
                        ? "bg-white font-medium text-black"
                        : "bg-[#15161C] text-white/70 hover:bg-white hover:text-black"
                    }`}
                  >
                    {preset.label} • {(preset.value / 1000).toFixed(0)}K €
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-xs tabular-nums text-white/70">
              {simulation.selectedCreatorIds.length} creatori •{" "}
              {simulation.totalAllocatedEur.toLocaleString("ro-RO")} € alocați
            </span>
          </div>

          <div className="relative mt-4 flex h-11 items-center print:hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-white/15"
            />
            <input
              type="range"
              min={6000}
              max={25000}
              step={1000}
              value={budget}
              aria-label="Buget campanie în euro"
              onChange={(e) => onBudgetChange(Number(e.target.value))}
              style={{ accentColor }}
              className="relative z-10 h-11 w-full cursor-pointer appearance-none bg-transparent"
            />
          </div>
          <div className="mt-2.5 flex justify-between font-mono text-xs tabular-nums text-white/50 print:hidden">
            <span>6.000 €</span>
            <span>{recommendedBudget.toLocaleString("ro-RO")} € recomandat</span>
            <span>25.000 €</span>
          </div>
        </div>

        {/* 2-Column Studio Noir Bento: Recharts Bar + Impact Outcome */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-white">
                Audiență unică netă (mii de fani ne-dublați)
              </span>
              <span className="font-mono text-xs uppercase tabular-nums text-white/50">
                K fani
              </span>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.55)", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={false}
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString("ro-RO")}K fani unici`, "Reach"]}
                    contentStyle={{
                      backgroundColor: "#0B0C10",
                      borderRadius: "16px",
                      border: "1px solid rgba(255,255,255,0.14)",
                      boxShadow: "0 16px 36px rgba(0,0,0,0.65)",
                      color: "#FFFFFF",
                      fontSize: "12px",
                      padding: "10px 14px",
                    }}
                    labelStyle={{
                      color: "rgba(255,255,255,0.62)",
                      fontFamily: "var(--font-ls-mono), monospace",
                      fontSize: "12px",
                      marginBottom: "4px",
                    }}
                    itemStyle={{
                      color: "#FFFFFF",
                      fontWeight: 500,
                      fontSize: "12px",
                      padding: 0,
                    }}
                  />
                  <Bar dataKey="reach" radius={[8, 8, 0, 0]} maxBarSize={96}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOpt ? accentColor : "#2A2C36"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 lg:col-span-5">
            <div>
              <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                Câștig net față de selecția naivă
              </div>
              <div className="mt-2.5 text-4xl font-medium tabular-nums tracking-[-0.03em] text-white sm:text-5xl">
                +<AnimatedNumber value={simulation.efficiencyGainPct} format={(n) => `${Math.round(n)}%`} />{" "}
                <span className="text-white/40">audiență</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-white/70">
                Selecția clasică repetă{" "}
                <strong className="font-mono text-white">
                  {Math.round(simulation.naiveOverlapPct * 100)}%
                </strong>{" "}
                din fani. Mixul AI coboară suprapunerea la{" "}
                <strong className="font-mono text-white">
                  {Math.round(simulation.optimizedOverlapPct * 100)}%
                </strong>
                .
              </p>
            </div>

            {/* Dark Venn schematic */}
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.08] pt-4">
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                  Naivă ({Math.round(simulation.naiveOverlapPct * 100)}%)
                </div>
                <svg viewBox="0 0 120 46" className="mt-1.5 h-10 w-28" aria-hidden="true">
                  <circle cx="48" cy="23" r="15" fill="#E9EBF3" fillOpacity="0.16" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
                  <circle cx="60" cy="23" r="15" fill="#E9EBF3" fillOpacity="0.16" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
                  <circle cx="72" cy="23" r="15" fill="#F87171" fillOpacity="0.28" stroke="#F87171" strokeWidth="1" />
                </svg>
              </div>
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.04em]" style={{ color: accentColor }}>
                  Optimizat ({Math.round(simulation.optimizedOverlapPct * 100)}%)
                </div>
                <svg viewBox="0 0 120 46" className="mt-1.5 h-10 w-28" aria-hidden="true">
                  <circle data-venn-left cx={60 - optSpread * 1.9} cy="23" r="14" fill={accentColor} fillOpacity="0.24" stroke={accentColor} strokeWidth="1.2" />
                  <circle cx="60" cy="23" r="14" fill="#FFFFFF" fillOpacity="0.16" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
                  <circle data-venn-right cx={60 + optSpread * 1.9} cy="23" r="14" fill={accentColor} fillOpacity="0.24" stroke={accentColor} strokeWidth="1.2" />
                </svg>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/[0.08] pt-4">
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                  Vizualizări estimate
                </div>
                <div className="mt-1 text-2xl font-medium tabular-nums text-white">
                  <AnimatedNumber
                    value={simulation.estViews}
                    format={(n) => Math.round(n).toLocaleString("ro-RO")}
                  />
                </div>
              </div>
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
                  Economie CPV
                </div>
                <div className="mt-1 text-2xl font-medium tabular-nums text-[#4ADE80]">
                  -<AnimatedNumber value={savedCpvPct} format={(n) => `${Math.round(n)}%`} /> / view
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
