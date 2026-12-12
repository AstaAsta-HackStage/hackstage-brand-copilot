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
      label: "Reach unic est.",
      value: formatCompact(mix.uniqueReach),
      delta: `${reachGain >= 0 ? "+" : ""}${formatPct(reachGain)} vs. clasic`,
      good: reachGain >= 0,
    },
    {
      label: "Overlap audiență",
      value: (
        <span className="inline-flex items-center gap-2">
          <span className="text-[#DC2626]">{formatPct(naive.avgOverlapPct)}</span>
          <ArrowRight className="size-5 text-[#9BA3B4]" />
          <span className="text-[#16A34A]">{formatPct(mix.avgOverlapPct)}</span>
        </span>
      ),
      delta: "public plătit o singură dată",
      good: mix.avgOverlapPct <= naive.avgOverlapPct,
    },
    {
      label: "Cost / vizualizare",
      value: mix.cpvEur > 0 ? `${(mix.cpvEur * 100).toFixed(1)}¢` : "–",
      delta: `${cpvChange <= 0 ? "" : "+"}${formatPct(cpvChange)} CPV`,
      good: cpvChange <= 0,
    },
    {
      label: "Cost total",
      value: formatEur(mix.totalCostEur),
      delta: `${mix.creatorIds.length} creatori`,
      good: true,
    },
  ];

  return (
    <div className="grid grid-cols-4 divide-x divide-[#E4E4E7] border-y border-[#E4E4E7]">
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-1.5 px-4 py-3 first:pl-0">
          <span className={eyebrow}>{it.label}</span>
          <span className={cn(display, "text-2xl font-semibold tabular-nums")}>{it.value}</span>
          <span className={cn("font-mono text-[11px] tabular-nums", it.good ? "text-[#16A34A]" : "text-[#DC2626]")}>{it.delta}</span>
        </div>
      ))}
    </div>
  );
}
