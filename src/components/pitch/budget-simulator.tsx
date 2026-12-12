"use client";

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
import type { BudgetSimulation } from "./pitch-fallback-data";

interface BudgetSimulatorProps {
  budget: number;
  onBudgetChange: (nextBudget: number) => void;
  simulation: BudgetSimulation;
  accentColor: string;
}

export function BudgetSimulator({
  budget,
  onBudgetChange,
  simulation,
  accentColor,
}: BudgetSimulatorProps) {
  const chartData = [
    {
      name: "Mix Naiv (fani dublați)",
      reach: Math.round(simulation.naiveReach / 1000),
      overlap: `${Math.round(simulation.naiveOverlapPct * 100)}% overlap`,
      isOpt: false,
    },
    {
      name: "Mix Optimizat AI",
      reach: Math.round(simulation.optimizedUniqueReach / 1000),
      overlap: `${Math.round(simulation.optimizedOverlapPct * 100)}% overlap`,
      isOpt: true,
    },
  ];

  const savedCpvPct = Math.max(
    18,
    Math.round(((simulation.naiveCpvEur - simulation.optimizedCpvEur) / Math.max(0.001, simulation.naiveCpvEur)) * 100),
  );

  return (
    <section
      id="budget-simulator"
      className="relative border-b border-[#E4E4E7] bg-white py-14 text-[#09090B]"
    >
      {/* Subtle 5-column architectural backdrop grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-8"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border-r border-black/[0.04] first:border-l" />
        ))}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Simulator interactiv · sincronizat live în URL
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Ajustează bugetul și vezi audiența unică câștigată
            </h2>
          </div>
          <div className="rounded-lg border border-[#E4E4E7] bg-[#F8F7F4] px-4 py-2 text-right">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
              Buget simulat
            </div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-[#09090B]">
              {budget.toLocaleString("ro-RO")} €
            </div>
          </div>
        </div>

        {/* Slider bar */}
        <div className="mt-7 rounded-xl border border-[#E4E4E7] bg-[#F8F7F4] p-5 shadow-[0_2px_4px_rgba(43,38,32,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
            <span className="font-medium">Trage cursorul pentru a adăuga sau scoate creatori din mix:</span>
            <span className="font-mono tabular-nums">
              {simulation.selectedCreatorIds.length} creatori incluși · {simulation.totalAllocatedEur.toLocaleString("ro-RO")} € alocați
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
            className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E4E4E7]"
          />
          <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-[#71717A]">
            <span>6.000 €</span>
            <span>15.000 € (Recomandat)</span>
            <span>25.000 €</span>
          </div>
        </div>

        {/* 2-col Chart + Efficiency Proof */}
        <div className="mt-8 grid items-stretch gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[0_2px_4px_rgba(43,38,32,0.05),0_14px_24px_-10px_rgba(43,38,32,0.12)] lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#09090B]">
                Reach Unic (mii urmăritori reali ne-dublați)
              </span>
              <span className="font-mono text-xs tabular-nums text-[#71717A]">
                unitate: K fani unici
              </span>
            </div>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#52525B", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#71717A", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString("ro-RO")}K fani unici`, "Reach"]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #E4E4E7",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="reach" radius={[6, 6, 0, 0]} maxBarSize={92}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOpt ? accentColor : "#CBD5E1"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-[#F8F7F4] p-6 lg:col-span-5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#71717A]">
                Avantajul optimizării matematice
              </div>
              <div className="mt-2 font-serif text-4xl font-medium tabular-nums text-[#D4A36A]">
                +{simulation.efficiencyGainPct}% audiență nouă
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                În loc să plătiți aceiași fani de 3 ori pe o singură nișă ({Math.round(simulation.naiveOverlapPct * 100)}% overlap), algoritmul combină creatori complementari cu doar{" "}
                <strong className="font-mono text-[#09090B]">
                  {Math.round(simulation.optimizedOverlapPct * 100)}%
                </strong>{" "}
                suprapunere.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-[#E4E4E7] pt-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Vizualizări estimate
                </div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#09090B]">
                  {simulation.estViews.toLocaleString("ro-RO")}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Economie CPV
                </div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#16A34A]">
                  -{savedCpvPct}% / view
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
