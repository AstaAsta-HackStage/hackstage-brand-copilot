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
      className="border-b border-white/[0.08] bg-black py-20 text-white print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
              Siguranță &amp; Conformitate • {brandName}
            </span>
            <h2 className="mt-2 text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Zero riscuri de imagine
            </h2>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
              Brand Safety ……… (04)
            </span>
            <div className="flex items-center gap-2.5 rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-4 py-1.5">
              <ShieldCheck className="size-4 text-[#4ADE80]" />
              <span className="font-mono text-xs text-white/75">Scor mix:</span>
              <span className="text-lg font-medium tabular-nums text-[#4ADE80]">
                {avgSafetyScore}/100
              </span>
            </div>
          </div>
        </div>

        {/* Visual 3-Pillar Studio Noir Bento */}
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Pillar 01: Audited Creators */}
          <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                (01) • Audit Creatori
              </div>
              <div className="mt-3 text-4xl font-medium tabular-nums tracking-[-0.03em] text-white">
                {displayCreators.length}/{displayCreators.length}
              </div>
              <p className="mt-1.5 text-sm text-white/65">
                Istoric curat, fără controverse.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-4">
              {displayCreators.map((cc) => {
                const c = cc.creator!;
                return (
                  <span
                    key={cc.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-[11px] text-white/80"
                  >
                    <span>{c.handle}</span>
                    <span className="font-semibold tabular-nums text-[#4ADE80]">
                      {c.brandSafetyScore}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Pillar 02: ANPC Pre-Check */}
          <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                (02) • Pre-Check ANPC
              </div>
              <div
                className="mt-3 text-4xl font-medium tabular-nums tracking-[-0.03em]"
                style={{ color: accentColor }}
              >
                100%
              </div>
              <p className="mt-1.5 text-sm text-white/65">
                Scanare video automată înainte de postare.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-4">
              {["#ad în primele 3s", "Mesaj cheie verificat", "Consum responsabil 18+"].map(
                (tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-1 font-mono text-[11px] text-[#4ADE80]"
                  >
                    ✓ {tag}
                  </span>
                ),
              )}
            </div>
          </div>

          {/* Pillar 03: Competitors Blocked */}
          <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                (03) • Concurență Blocată
              </div>
              <div className="mt-3 text-4xl font-medium tabular-nums tracking-[-0.03em] text-white">
                0
              </div>
              <p className="mt-1.5 text-sm text-white/65">
                Branduri rivale detectate automat în cadru.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-4">
              {competitors.length > 0 ? (
                competitors.map((comp) => (
                  <span
                    key={comp}
                    className="rounded-full border border-[#DC2626]/30 bg-[#DC2626]/15 px-2.5 py-1 font-mono text-[11px] text-[#F87171]"
                  >
                    ✕ {comp}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-[11px] text-white/70">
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
