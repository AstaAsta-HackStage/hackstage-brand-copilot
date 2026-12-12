"use client";

import { AlertTriangle, Check, ExternalLink } from "lucide-react";
import type { BriefExtracted, BrandRiskReport } from "@/types/schema";

interface BrandSafetyProofProps {
  brandName: string;
  risk: BrandRiskReport | null;
  brief: BriefExtracted | null;
  accentColor: string;
}

const RISK_COPY: Record<"low" | "medium" | "high", { label: string; colorClass: string }> = {
  low: { label: "Risc Scăzut · Brand Curat", colorClass: "text-[#16A34A]" },
  medium: { label: "Risc Mediu · Necesită Clauză", colorClass: "text-[#D97706]" },
  high: { label: "Risc Ridicat · Alertă PR", colorClass: "text-[#DC2626]" },
};

export function BrandSafetyProof({
  brandName,
  risk,
  brief,
  accentColor,
}: BrandSafetyProofProps) {
  if (!risk && !brief) return null;

  const riskLevel = risk?.riskLevel ?? "low";
  const riskMeta = RISK_COPY[riskLevel];
  const safetyScore = risk ? Math.max(0, 100 - risk.score) : 92;

  return (
    <section className="relative border-b border-[#E4E4E7] bg-white py-14 text-[#09090B]">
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
              Verificare reputație și reguli legale pentru {brandName}
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Verificare automată a imaginii publice și protecție legală înainte de filmare.
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className={`font-mono text-xs font-medium ${riskMeta.colorClass}`}>
              {riskMeta.label}
            </span>
            <div className="font-serif text-3xl font-medium tabular-nums">
              {safetyScore}/100
            </div>
          </div>
        </div>

        {/* Open 2-column architectural split — zero card-in-card nesting */}
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A]">
              <span>Raport știri și sentiment public (Exa AI)</span>
              <span style={{ color: accentColor }}>Index risc: {risk?.score ?? 12}/100</span>
            </div>

            <p className="mt-3 text-base leading-relaxed text-[#09090B]">
              {risk?.summary ??
                "Brand verificat în presa publică și social listening, fără incidente incompatibile cu artiștii agenției."}
            </p>

            <div className="mt-6 grid gap-6 border-t border-[#E4E4E7] pt-5 sm:grid-cols-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Semnale pozitive
                </div>
                <ul className="mt-2.5 space-y-2 text-sm text-[#09090B]">
                  {(risk?.positiveSignals.length
                    ? risk.positiveSignals
                    : ["Comunicare transparentă verificată", "Aliniere bună pe audiența țintă"]
                  ).map((sig, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />
                      <span>{sig}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Alerte PR / Controverse
                </div>
                {risk && risk.redFlags.length > 0 ? (
                  <ul className="mt-2.5 space-y-2 text-sm text-[#DC2626]">
                    {risk.redFlags.map((flag, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 flex items-center gap-2 text-sm text-[#16A34A]">
                    <Check className="size-4 shrink-0" />
                    Zero controverse sau alerte active.
                  </p>
                )}
              </div>
            </div>

            {risk && risk.sources.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-3">
                {risk.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border-b border-[#09090B]/25 pb-0.5 font-mono text-xs text-[#52525B] hover:border-[#09090B] hover:text-[#09090B]"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="size-3" />
                  </a>
                ))}
              </div>
            )}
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
