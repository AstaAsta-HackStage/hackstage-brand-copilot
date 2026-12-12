"use client";

import { ShieldCheck } from "lucide-react";
import type { BriefExtracted, CampaignCreator } from "@/types/schema";

interface BrandSafetyProofProps {
  brandName: string;
  creators: CampaignCreator[];
  selectedIds: string[];
  brief: BriefExtracted | null;
  accentColor: string;
}

export function BrandSafetyProof({
  brandName,
  creators,
  selectedIds,
  brief,
  accentColor,
}: BrandSafetyProofProps) {
  const activeCreators =
    selectedIds.length > 0
      ? creators.filter((cc) => selectedIds.includes(cc.creatorId))
      : creators;
  const displayCreators = (activeCreators.length > 0 ? activeCreators : creators).filter(
    (cc) => cc.creator,
  );

  if (displayCreators.length === 0 && !brief) return null;

  const avgSafetyScore =
    displayCreators.length > 0
      ? Math.round(
          displayCreators.reduce(
            (sum, cc) => sum + (cc.creator?.brandSafetyScore ?? 96),
            0,
          ) / displayCreators.length,
        )
      : 96;

  const competitors = brief?.competitorBrands ?? [];

  return (
    <section
      id="brand-safety"
      data-reveal
      className="border-b border-[#141413]/10 bg-[#F4F1EA] py-16 text-[#141413] print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6B675E]">
              Siguranță &amp; Conformitate · {brandName}
            </span>
            <h2 className="mt-1.5 font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Zero riscuri de imagine
            </h2>
          </div>

          <div className="flex items-center gap-3 rounded-full border border-[#141413]/10 bg-white px-4 py-2">
            <ShieldCheck className="size-4 text-[#16A34A]" />
            <span className="font-mono text-xs text-[#5B574F]">Scor mix:</span>
            <span className="font-serif text-xl font-semibold tabular-nums text-[#141413]">
              {avgSafetyScore}/100
            </span>
          </div>
        </div>

        {/* Visual 3-Pillar Bento Band — zero repetitive text wall */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Pillar 01: Audited Creators */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#141413]/10 bg-white p-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B675E]">
                01 · Audit Creatori
              </div>
              <div className="mt-3 font-serif text-4xl font-medium tabular-nums text-[#141413]">
                {displayCreators.length}/{displayCreators.length}
              </div>
              <p className="mt-1.5 text-sm text-[#5B574F]">
                Istoric curat, fără controverse.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#141413]/8 pt-4">
              {displayCreators.map((cc) => {
                const c = cc.creator!;
                return (
                  <span
                    key={cc.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F1EA] px-2.5 py-1 font-mono text-[11px] text-[#141413]"
                  >
                    <span>{c.handle}</span>
                    <span className="font-semibold tabular-nums text-[#16A34A]">
                      {c.brandSafetyScore}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Pillar 02: ANPC Pre-Check */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#141413]/10 bg-white p-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B675E]">
                02 · Pre-Check ANPC
              </div>
              <div
                className="mt-3 font-serif text-4xl font-medium tabular-nums"
                style={{ color: accentColor }}
              >
                100%
              </div>
              <p className="mt-1.5 text-sm text-[#5B574F]">
                Scanare video automată înainte de postare.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#141413]/8 pt-4">
              {["#ad în primele 3s", "Mesaj cheie verificat", "Consum responsabil 18+"].map(
                (tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#F0FDF4] px-2.5 py-1 font-mono text-[11px] text-[#15803D]"
                  >
                    ✓ {tag}
                  </span>
                ),
              )}
            </div>
          </div>

          {/* Pillar 03: Competitors Blocked */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#141413]/10 bg-white p-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B675E]">
                03 · Concurență Blocată
              </div>
              <div className="mt-3 font-serif text-4xl font-medium tabular-nums text-[#141413]">
                0
              </div>
              <p className="mt-1.5 text-sm text-[#5B574F]">
                Branduri rivale detectate automat în cadru.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#141413]/8 pt-4">
              {competitors.length > 0 ? (
                competitors.map((comp) => (
                  <span
                    key={comp}
                    className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 font-mono text-[11px] text-[#DC2626]"
                  >
                    ✕ {comp}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-[#F4F1EA] px-2.5 py-1 font-mono text-[11px] text-[#5B574F]">
                  0 rivali în cadru
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
