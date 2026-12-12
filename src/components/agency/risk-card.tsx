"use client";
import { ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { BrandRiskReport } from "@/types/schema";
import { AiBadge } from "./ai-badge";
import { RISK_LABEL, RISK_TONE, card, display, eyebrow } from "./labels";

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** A2 · Exa Brand Risk Score (0 = safe, 100 = very risky). */
export function RiskCard({ risk }: { risk: BrandRiskReport | null }) {
  const [allFlags, setAllFlags] = useState(false);
  if (!risk) {
    return (
      <section className={cn(card, "p-4")}>
        <p className={eyebrow}>Brand Risk · Exa</p>
        <p className="mt-2 text-sm text-white/55">Verificarea reputației rulează…</p>
      </section>
    );
  }
  const tone = RISK_TONE[risk.riskLevel];
  return (
    <section className={cn(card, "flex flex-col gap-4 p-4")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className={eyebrow}>Brand Risk · Exa</p>
          <p className="flex items-baseline gap-1">
            <span className={cn(display, "text-4xl font-semibold tabular-nums", tone.text)}>{risk.score}</span>
            <span className="font-[family-name:var(--font-ls-mono)] text-sm text-white/55">/100</span>
          </p>
        </div>
        <span className={cn("shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", tone.pill)}>{RISK_LABEL[risk.riskLevel]}</span>
      </div>

      <p className="line-clamp-3 text-sm leading-relaxed text-white/70">{risk.summary}</p>
      <AiBadge />

      {risk.redFlags.length > 0 && (
        <ul className="flex flex-col gap-2">
          {/* two flags written out in full (a row of "…" read as filler on the projector); the rest on demand */}
          {risk.redFlags.slice(0, allFlags ? undefined : 2).map((flag) => (
            <li key={flag} className="flex gap-2 text-[13px] leading-snug">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#DC2626]" />
              <span>{flag}</span>
            </li>
          ))}
        </ul>
      )}
      {risk.redFlags.length > 2 && (
        <button
          type="button"
          onClick={() => setAllFlags((v) => !v)}
          aria-expanded={allFlags}
          className="-mt-1 inline-flex min-h-10 items-center gap-1.5 self-start text-[13px] text-white/60 hover:text-white"
        >
          {allFlags ? "Arată mai puțin" : `Arată tot (${risk.redFlags.length})`}
          <ChevronDown className={cn("size-4 transition-transform duration-300", allFlags && "rotate-180")} />
        </button>
      )}

      {risk.sources.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/[0.08] pt-3">
          {risk.sources.slice(0, 3).map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              title={s.title}
              className="inline-flex min-h-10 items-center gap-1 self-start font-[family-name:var(--font-ls-mono)] text-[11px] text-white/55 hover:text-[color-mix(in_oklab,var(--brand),white_45%)]"
            >
              {host(s.url)}
              <ExternalLink className="size-3" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
