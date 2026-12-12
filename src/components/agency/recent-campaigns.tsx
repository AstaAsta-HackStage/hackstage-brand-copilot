"use client";
/**
 * P4 · Recent campaigns: the 4 newest first; "Mai multe" reveals 4 more at a time (cards rise in, staggered),
 * until all are shown, then "Restrânge" folds back to 4. Static under prefers-reduced-motion.
 */
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { MOCK_CAMPAIGN_IDS } from "@/lib/mock-data";
import { cn, formatEur } from "@/lib/utils";
import type { Campaign } from "@/types/schema";
import { STATUS_LABEL, withAgency } from "./labels";

const PAGE = 4;
// The seeded demo campaigns (VOLTZ, Lumina, Trotix) stay on top, so test briefs never push them out of sight
const PINNED: string[] = [MOCK_CAMPAIGN_IDS.voltz, MOCK_CAMPAIGN_IDS.lumina, MOCK_CAMPAIGN_IDS.trotix];
const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(
    new Date(iso),
  );

export function RecentCampaigns({ campaigns: all, agencySlug }: { campaigns: Campaign[]; agencySlug?: string }) {
  const campaigns = [
    ...PINNED.flatMap((id) => all.filter((c) => c.id === id)),
    ...all.filter((c) => !PINNED.includes(c.id)),
  ];
  const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
  const [shown, setShown] = useState(PAGE);
  const [from, setFrom] = useState(PAGE); // first index of the batch that just appeared (animates in)
  const top = useRef<HTMLElement>(null);
  const visible = Math.min(shown, campaigns.length);
  const left = campaigns.length - visible;

  const more = () => {
    setFrom(visible);
    setShown(visible + PAGE);
  };
  const less = () => {
    setFrom(PAGE);
    setShown(PAGE);
    top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  return (
    <section ref={top} className="flex scroll-mt-20 flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-[clamp(30px,3.6vw,48px)] leading-none font-medium tracking-[-0.035em]">Campanii recente</h2>
        <span className={`${label} text-white/50 tabular-nums`}>
          ({String(visible).padStart(2, "0")}/{String(campaigns.length).padStart(2, "0")})
        </span>
      </div>
      {campaigns.length === 0 ? (
        <p className="rounded-[28px] bg-[#0B0C10] px-7 py-6 text-white/60">Nicio campanie încă. Începe cu un brief.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.slice(0, visible).map((c, i) => (
            <li
              key={c.id}
              className={cn(i >= from && "animate-[hs-card-in_700ms_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-none")}
              style={i >= from ? { animationDelay: `${(i - from) * 90}ms` } : undefined}
            >
              <Link
                href={withAgency(`/agency/campaigns/${c.id}`, agencySlug)}
                className="group flex min-h-[200px] flex-col justify-between gap-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 transition-colors duration-300 hover:bg-white hover:text-black"
              >
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-50 tabular-nums`}>({String(i + 1).padStart(2, "0")})</span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-white/80 transition-colors group-hover:bg-black/5 group-hover:text-black">
                    {STATUS_LABEL[c.status]}
                  </span>
                </span>
                <span className="text-[clamp(28px,3vw,40px)] leading-none font-medium tracking-[-0.035em]">{c.brandName}</span>
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-60`}>
                    {formatEur(c.budgetEur)} • {fmtDate(c.createdAt)}
                  </span>
                  <span className="grid size-11 place-items-center rounded-full bg-white/10 text-white transition-transform duration-300 group-hover:rotate-45 group-hover:bg-black group-hover:text-white">
                    <ArrowUpRight className="size-5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {campaigns.length > PAGE && (
        <div className="flex justify-center">
          {left > 0 ? (
            <button
              type="button"
              onClick={more}
              aria-label={`Arată încă ${Math.min(PAGE, left)} campanii`}
              className="group flex min-h-12 items-center gap-3 rounded-full bg-[#15161C] py-1.5 pr-1.5 pl-5 text-[15px] font-medium text-white transition-colors duration-300 hover:bg-white hover:text-black"
            >
              Mai multe
              <span className={`${label} opacity-60 tabular-nums`}>+{Math.min(PAGE, left)}</span>
              <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-white/10 transition-colors duration-300 group-hover:bg-black group-hover:text-white">
                <ArrowDown className="size-4 animate-[hs-nudge_1.6s_ease-in-out_infinite] motion-reduce:animate-none" />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={less}
              className="group flex min-h-12 items-center gap-3 rounded-full bg-[#15161C] py-1.5 pr-1.5 pl-5 text-[15px] font-medium text-white/80 transition-colors duration-300 hover:bg-white hover:text-black"
            >
              Restrânge
              <span className="grid size-9 place-items-center rounded-full bg-white/10 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:bg-black group-hover:text-white">
                <ArrowUp className="size-4" />
              </span>
            </button>
          )}
        </div>
      )}
      <style>
        {"@keyframes hs-card-in{from{opacity:0;transform:translateY(40px) scale(.97);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}" +
          "@keyframes hs-nudge{0%,100%{transform:translateY(-2px)}50%{transform:translateY(3px)}}"}
      </style>
    </section>
  );
}
