"use client";

import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { CampaignCreator, Niche } from "@/types/schema";

interface CreatorRosterProps {
  creators: CampaignCreator[];
  selectedIds: string[];
  accentColor: string;
}

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function CreatorRoster({ creators, selectedIds, accentColor }: CreatorRosterProps) {
  return (
    <section className="border-b border-[#E4E4E7] bg-[#F8F7F4] py-14 text-[#09090B]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Portofoliu selectat pentru acest brief
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Creatorii propuși în mixul campaniei
            </h2>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#52525B]">
            {selectedIds.length} din {creators.length} activi la bugetul curent
          </span>
        </div>

        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((cc) => {
            const c = cc.creator;
            if (!c) return null;
            const isIncluded = selectedIds.includes(cc.creatorId);
            return (
              <article
                key={cc.id}
                style={isIncluded ? { borderColor: accentColor } : undefined}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-all ${
                  isIncluded
                    ? "shadow-[0_2px_4px_rgba(43,38,32,0.06),0_14px_24px_-10px_rgba(43,38,32,0.14)]"
                    : "border-[#E4E4E7] opacity-60"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex size-11 shrink-0 items-center justify-center rounded-full font-sans text-sm font-semibold text-white"
                        style={{ backgroundColor: isIncluded ? accentColor : "#71717A" }}
                      >
                        {getInitials(c.fullName)}
                      </div>
                      <div>
                        <h3 className="font-sans text-base font-semibold leading-tight">{c.fullName}</h3>
                        <p className="font-mono text-xs text-[#71717A]">{c.handle}</p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                        isIncluded
                          ? "border border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]"
                          : "border border-[#E4E4E7] bg-[#F8F7F4] text-[#71717A]"
                      }`}
                    >
                      {isIncluded && <CheckCircle2 className="size-3" />}
                      {isIncluded ? "Inclus în mix" : "Buget extins"}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-medium text-[#52525B]">
                    {NICHE_LABELS[c.niche]} · <span className="text-[#71717A]">{c.tone}</span>
                  </p>
                  {c.bioSummary && (
                    <p className="mt-1.5 text-sm leading-snug text-[#52525B]">{c.bioSummary}</p>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#E4E4E7] pt-3.5">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Reach nou</div>
                    <div className="font-mono text-sm font-semibold tabular-nums">
                      +{Math.round(cc.uniqueReachEst / 1000)}K
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Safety</div>
                    <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#16A34A]">
                      <ShieldCheck className="size-3.5" />
                      {c.brandSafetyScore}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Tarif</div>
                    <div className="font-mono text-sm font-semibold tabular-nums">
                      {cc.allocatedFeeEur.toLocaleString("ro-RO")} €
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
