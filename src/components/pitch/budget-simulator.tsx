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
      className="border-b border-[#141413]/10 bg-white py-16 text-[#141413] print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Simulează bugetul
            </h2>
            <p className="mt-1.5 text-sm text-[#5B574F]">
              Ajustează suma și vezi mixul optim de creatori în timp real.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B675E]">
              Buget simulat
            </span>
            <div className="font-serif text-4xl font-medium tabular-nums text-[#141413]">
              <AnimatedNumber
                value={budget}
                format={(n) => `${Math.round(n).toLocaleString("ro-RO")} €`}
              />
            </div>
          </div>
        </div>

        {/* Clean tactile warm-stone slider tray */}
        <div className="mt-7 rounded-2xl border border-[#141413]/10 bg-[#F4F1EA] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {presets.map((preset) => {
                const isActive = budget === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onBudgetChange(preset.value)}
                    className={`rounded-full px-3.5 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      isActive
                        ? "bg-[#141413] font-medium text-[#FAF8F4]"
                        : "bg-white/80 text-[#5B574F] hover:bg-white hover:text-[#141413]"
                    }`}
                  >
                    {preset.label} · {(preset.value / 1000).toFixed(0)}K €
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-xs tabular-nums text-[#141413]">
              {simulation.selectedCreatorIds.length} creatori · {simulation.totalAllocatedEur.toLocaleString("ro-RO")} € alocați
            </span>
          </div>

          <input
            type="range"
            min={6000}
            max={25000}
            step={1000}
            value={budget}
            aria-label="Buget campanie în euro"
            onChange={(e) => onBudgetChange(Number(e.target.value))}
            style={{ accentColor }}
            className="mt-5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#D8D2C6] print:hidden"
          />
          <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-[#6B675E] print:hidden">
            <span>6.000 €</span>
            <span>{recommendedBudget.toLocaleString("ro-RO")} € recomandat</span>
            <span>25.000 €</span>
          </div>
        </div>

        {/* Clean 2-column chart & outcome split */}
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-[#141413]">
                Audiență unică netă (mii de fani ne-dublați)
              </span>
              <span className="font-mono text-xs tabular-nums text-[#6B675E]">K fani</span>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#5B574F", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#6B675E", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString("ro-RO")}K fani unici`, "Reach"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid rgba(20,20,19,0.12)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="reach" radius={[6, 6, 0, 0]} maxBarSize={96}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOpt ? accentColor : "#D8D2C6"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-[#141413]/10 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B675E]">
              Câștig net față de selecția naivă
            </div>
            <div className="mt-2 font-serif text-4xl font-medium tabular-nums text-[#B48A4E] sm:text-5xl">
              +<AnimatedNumber value={simulation.efficiencyGainPct} format={(n) => `${Math.round(n)}%`} /> audiență nouă
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#5B574F]">
              Selecția clasică repetă{" "}
              <strong className="font-mono text-[#141413]">
                {Math.round(simulation.naiveOverlapPct * 100)}%
              </strong>{" "}
              din fani. Mixul AI coboară suprapunerea la{" "}
              <strong className="font-mono text-[#141413]">
                {Math.round(simulation.optimizedOverlapPct * 100)}%
              </strong>
              .
            </p>

            {/* Editorial Venn schematic */}
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#141413]/10 pt-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B675E]">
                  Naivă ({Math.round(simulation.naiveOverlapPct * 100)}%)
                </div>
                <svg viewBox="0 0 120 46" className="mt-1.5 h-10 w-28" aria-hidden="true">
                  <circle cx="48" cy="23" r="15" fill="#9CA3AF" fillOpacity="0.32" stroke="#71717A" strokeWidth="1" />
                  <circle cx="60" cy="23" r="15" fill="#9CA3AF" fillOpacity="0.32" stroke="#71717A" strokeWidth="1" />
                  <circle cx="72" cy="23" r="15" fill="#E11D48" fillOpacity="0.22" stroke="#71717A" strokeWidth="1" />
                </svg>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.06em]" style={{ color: accentColor }}>
                  Optimizat ({Math.round(simulation.optimizedOverlapPct * 100)}%)
                </div>
                <svg viewBox="0 0 120 46" className="mt-1.5 h-10 w-28" aria-hidden="true">
                  <circle data-venn-left cx={60 - optSpread * 1.9} cy="23" r="14" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.2" />
                  <circle cx="60" cy="23" r="14" fill="#B48A4E" fillOpacity="0.16" stroke="#B48A4E" strokeWidth="1.2" />
                  <circle data-venn-right cx={60 + optSpread * 1.9} cy="23" r="14" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.2" />
                </svg>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#141413]/10 pt-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B675E]">
                  Vizualizări estimate
                </div>
                <div className="mt-1 font-serif text-2xl font-medium tabular-nums text-[#141413]">
                  <AnimatedNumber
                    value={simulation.estViews}
                    format={(n) => Math.round(n).toLocaleString("ro-RO")}
                  />
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B675E]">
                  Economie CPV
                </div>
                <div className="mt-1 font-serif text-2xl font-medium tabular-nums text-[#16A34A]">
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
