"use client";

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
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Creatorii selectați pentru campanie
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Fiecare creator este inclus în funcție de audiența unică adusă în bugetul simulat.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#52525B]">
            {selectedIds.length} din {creators.length} activi acum
          </span>
        </div>

        {/* Architectural hairline roster table/rows — zero rounded SaaS badge spam */}
        <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7] bg-white">
          {creators.map((cc) => {
            const c = cc.creator;
            if (!c) return null;
            const isIncluded = selectedIds.includes(cc.creatorId);
            return (
              <div
                key={cc.id}
                style={isIncluded ? { borderLeftColor: accentColor, borderLeftWidth: "3px" } : undefined}
                className={`grid items-center gap-4 px-4 py-5 transition-opacity sm:px-6 lg:grid-cols-12 ${
                  isIncluded ? "opacity-100" : "opacity-50"
                }`}
              >
                <div className="flex items-center gap-4 lg:col-span-4">
                  <div
                    className="flex size-10 shrink-0 items-center justify-center rounded-[2px] font-mono text-xs font-semibold text-white"
                    style={{ backgroundColor: isIncluded ? "#070B14" : "#9CA3AF" }}
                  >
                    {getInitials(c.fullName)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-serif text-xl font-medium leading-tight text-[#09090B]">
                      {c.fullName}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#71717A]">
                      {c.handle} · {NICHE_LABELS[c.niche]}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-[#52525B] lg:col-span-4">
                  {c.bioSummary ?? c.tone}
                </p>

                <div className="grid grid-cols-3 gap-4 border-t border-[#E4E4E7] pt-3 lg:col-span-4 lg:border-t-0 lg:pt-0">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Reach nou</div>
                    <div className="font-mono text-sm font-medium tabular-nums">
                      +{Math.round(cc.uniqueReachEst / 1000)}K
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">Safety</div>
                    <div className="font-mono text-sm font-medium tabular-nums text-[#16A34A]">
                      {c.brandSafetyScore}/100
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[10px] uppercase text-[#71717A]">
                      {isIncluded ? "Onorariu" : "Buget extins"}
                    </div>
                    <div className="font-mono text-sm font-semibold tabular-nums">
                      {cc.allocatedFeeEur.toLocaleString("ro-RO")} €
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
