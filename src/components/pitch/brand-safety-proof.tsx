"use client";

import { Check, ShieldCheck } from "lucide-react";
import type { BriefExtracted, CampaignCreator, Niche } from "@/types/schema";

interface BrandSafetyProofProps {
  brandName: string;
  creators: CampaignCreator[];
  selectedIds: string[];
  brief: BriefExtracted | null;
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

  return (
    <section
      id="brand-safety"
      data-reveal
      className="relative border-b border-[#E4E4E7] bg-white py-14 text-[#09090B] print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-8"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border-r border-black/[0.04] first:border-l" />
        ))}
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-6">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Brand-Safety Creatori și reguli legale pentru {brandName}
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Fiecare creator din mix este auditat pe conținutul anterior, iar fiecare clip trece prin pre-check ANPC înainte de publicare.
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#16A34A]">
              <ShieldCheck className="size-3.5" />
              Mix Verificat Brand-Safe
            </span>
            <div className="font-serif text-3xl font-medium tabular-nums">
              {avgSafetyScore}/100
            </div>
          </div>
        </div>

        {/* Open 2-column architectural split — zero card-in-card nesting */}
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A]">
              <span>Audit Brand-Safety pe creatorii selectați</span>
              <span style={{ color: accentColor }}>
                {displayCreators.length} creatori auditați
              </span>
            </div>

            <div className="mt-3 divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
              {displayCreators.map((cc) => {
                const c = cc.creator!;
                return (
                  <div
                    key={cc.id}
                    className="flex items-start justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-serif text-lg font-medium text-[#09090B]">
                          {c.fullName}
                        </span>
                        <span className="font-mono text-xs text-[#71717A]">
                          {c.handle}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#52525B]">
                          · {NICHE_LABELS[c.niche] ?? c.niche}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-[#52525B]">
                        Ton editorial: {c.tone}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#16A34A]">
                        {c.brandSafetyScore}/100
                      </span>
                      <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                        Curat
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2 text-sm text-[#09090B]">
                <Check className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />
                <span>
                  Istoric postări auditat — fără conținut incompatibil sau limbaj riscant
                </span>
              </div>
              <div className="flex items-start gap-2 text-sm text-[#09090B]">
                <Check className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />
                <span>
                  Aliniere de audiență și ton cu valorile {brandName}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Guardrails & ANPC Compliance Gate (clean hairline column, zero jargon) */}
          <div className="border-t border-[#E4E4E7] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A]">
              Control automat pe fiecare clip video
            </div>
            <h3 className="mt-2 font-serif text-2xl font-medium">
              Garanția „Zero Surprize” înainte de postare
            </h3>

            <div className="mt-5 space-y-4 text-sm">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Cerințe obligatorii în brief
                </span>
                <ul className="mt-2 space-y-1.5 text-[#09090B]">
                  {(brief?.mandatoryMessages ?? ["Marcaj #ad / #parteneriat vizibil"]).map((m, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {brief && brief.competitorBrands.length > 0 && (
                <div className="border-t border-[#E4E4E7] pt-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                    Branduri concurente blocate vizual în cadru
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {brief.competitorBrands.map((comp) => (
                      <span
                        key={comp}
                        className="rounded-[2px] border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 font-mono text-xs text-[#DC2626]"
                      >
                        {comp}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <p className="border-t border-[#E4E4E7] pt-4 text-xs leading-relaxed text-[#52525B]">
                Fiecare filmare trimisă de creator este verificată automat la secundă pentru marcajul legal ANPC și absența produselor rivale înainte să devină vizibilă în Delivery Room.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
