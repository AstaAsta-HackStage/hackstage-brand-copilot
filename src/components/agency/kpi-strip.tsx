import { ArrowRight } from "lucide-react";
import { cn, formatCompact, formatEur, formatPct } from "@/lib/utils";
import type { MixMetrics } from "@/types/schema";
import { display, eyebrow } from "./labels";

/** A2 · KPI band: optimized mix vs the classic "biggest follower counts" pick. */
export function KpiStrip({ mix, naive }: { mix: MixMetrics; naive: MixMetrics }) {
  const reachGain = naive.uniqueReach > 0 ? mix.uniqueReach / naive.uniqueReach - 1 : 0;
  const cpvChange = naive.cpvEur > 0 && mix.cpvEur > 0 ? mix.cpvEur / naive.cpvEur - 1 : 0;

  const items = [
    {
      label: "Reach unic",
      title: "Reach unic estimat: urmăritori numărați o singură dată",
      value: formatCompact(mix.uniqueReach),
      delta: `${reachGain >= 0 ? "+" : ""}${formatPct(reachGain)} vs. clasic`,
      good: reachGain >= 0,
    },
    {
      label: "Overlap",
      title: "Suprapunerea medie de audiență între creatori",
      value: (
        <span className="inline-flex items-center gap-2">
          <span className="text-[#F87171]">{formatPct(naive.avgOverlapPct)}</span>
          <ArrowRight className="size-5 text-white/40" />
          <span className="text-[#4ADE80]">{formatPct(mix.avgOverlapPct)}</span>
        </span>
      ),
      delta: "public plătit o singură dată",
      good: mix.avgOverlapPct <= naive.avgOverlapPct,
    },
    {
      label: "Cost / view",
      title: "Cost pe vizualizare unică (CPV)",
      value: mix.cpvEur > 0 ? `${mix.cpvEur.toFixed(3).replace(".", ",")} €` : "–",
      delta: `${cpvChange <= 0 ? "" : "+"}${formatPct(cpvChange)} CPV`,
      good: cpvChange <= 0,
    },
    {
      label: "Total",
      title: "Costul total al mixului",
      value: formatEur(mix.totalCostEur),
      delta: `${mix.creatorIds.length} creatori`,
      good: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 border-y border-white/[0.08] sm:grid-cols-4 sm:divide-x sm:divide-white/[0.08]">
      {items.map((it) => (
        <div key={it.label} className="flex min-w-0 flex-col gap-1.5 py-3 pr-3 sm:px-4 sm:first:pl-0">
          <span className={cn(eyebrow, "truncate whitespace-nowrap")} title={it.title}>
            {it.label}
          </span>
          <span className={cn(display, "text-2xl font-semibold tabular-nums")}>{it.value}</span>
          <span className={cn("font-[family-name:var(--font-ls-mono)] text-[11px] tabular-nums", it.good ? "text-[#4ADE80]" : "text-[#F87171]")}>{it.delta}</span>
        </div>
      ))}
    </div>
  );
}
