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

  return (
    <section
      id="budget-simulator"
      className="relative border-b border-[#E4E4E7] bg-white py-14 text-[#09090B]"
    >
      {/* Subtle 5-column architectural grid */}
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
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Simulare buget și audiență unică
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Ajustează bugetul pentru a recalcula instant creatorii selectați și suprapunerea de public.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A]">
              Buget simulat
            </span>
            <div className="font-serif text-4xl font-medium tabular-nums text-[#09090B]">
              {budget.toLocaleString("ro-RO")} €
            </div>
          </div>
        </div>

        {/* Clean hairline control bar (zero card-in-card nesting) */}
        <div className="mt-7 border-y border-[#E4E4E7] bg-[#F8F7F4]/70 px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
            <span>Mișcă cursorul între 6.000 € și 25.000 €</span>
            <span className="font-mono tabular-nums text-[#09090B]">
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
            className="mt-3.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#D4D4D8]"
          />
          <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-[#71717A]">
            <span>6.000 €</span>
            <span>15.000 € recomandat</span>
            <span>25.000 €</span>
          </div>
        </div>

        {/* Open 2-column architectural split separated by 1px hairline */}
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-[#09090B]">
                Audiență unică netă (mii de fani ne-dublați)
              </span>
              <span className="font-mono text-xs tabular-nums text-[#71717A]">K fani</span>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#52525B", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#71717A", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString("ro-RO")}K fani unici`, "Reach"]}
                    contentStyle={{
                      borderRadius: "2px",
                      border: "1px solid #E4E4E7",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="reach" radius={[2, 2, 0, 0]} maxBarSize={96}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOpt ? accentColor : "#D6D3CD"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-[#E4E4E7] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="text-xs uppercase tracking-[0.08em] text-[#71717A]">
              Câștig net față de selecția naivă
            </div>
            <div className="mt-2 font-serif text-4xl font-medium tabular-nums text-[#B48A4E] sm:text-5xl">
              +{simulation.efficiencyGainPct}% audiență nouă
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
              O selecție clasică după numărul brut de urmăritori repetă aceiași fani în proporție de{" "}
              <strong className="font-mono text-[#09090B]">
                {Math.round(simulation.naiveOverlapPct * 100)}%
              </strong>
              . Mixul optimizat combină nișe complementare și coboară suprapunerea la{" "}
              <strong className="font-mono text-[#09090B]">
                {Math.round(simulation.optimizedOverlapPct * 100)}%
              </strong>
              .
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E4E4E7] pt-5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Vizualizări estimate
                </div>
                <div className="mt-1 font-serif text-2xl font-medium tabular-nums text-[#09090B]">
                  {simulation.estViews.toLocaleString("ro-RO")}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Economie CPV
                </div>
                <div className="mt-1 font-serif text-2xl font-medium tabular-nums text-[#16A34A]">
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
