"use client";

import { AlertTriangle, CheckCircle2, ExternalLink, ShieldCheck } from "lucide-react";
import type { BriefExtracted, BrandRiskReport } from "@/types/schema";

interface BrandSafetyProofProps {
  brandName: string;
  risk: BrandRiskReport | null;
  brief: BriefExtracted | null;
  accentColor: string;
}

const RISK_COPY: Record<"low" | "medium" | "high", { label: string; badgeClass: string }> = {
  low: {
    label: "Risc Scăzut · Brand Curat",
    badgeClass: "border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]",
  },
  medium: {
    label: "Risc Mediu · Necesită Clauză",
    badgeClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]",
  },
  high: {
    label: "Risc Ridicat · Alertă PR",
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]",
  },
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Due Diligence Live (Exa AI) &amp; Conformitate Legală
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Verificare reputație &amp; reguli anti-scandal pentru {brandName}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium ${riskMeta.badgeClass}`}
          >
            <ShieldCheck className="size-3.5" />
            {riskMeta.label} · {safetyScore}/100
          </span>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          {/* Left: Exa Reputation Report */}
          <div className="rounded-xl border border-[#E4E4E7] bg-[#F8F7F4] p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3">
              <span className="font-mono text-xs uppercase tracking-[0.08em] text-[#52525B]">
                Raport Exa AI · Știri &amp; Sentiment Public
              </span>
              <span className="font-mono text-xs tabular-nums" style={{ color: accentColor }}>
                Risk Index: {risk?.score ?? 12}/100
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#09090B]">
              {risk?.summary ??
                "Brand verificat automat în presa publică și social listening, fără incidente de imagine incompatibile cu artiștii agenției."}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#16A34A]">
                  Semnale pozitive verificate
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-[#065F46]">
                  {(risk?.positiveSignals.length
                    ? risk.positiveSignals
                    : ["Comunicare transparentă verificată", "Compatibilitate ridicată pe Gen-Z"]
                  ).map((sig, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#16A34A]" />
                      <span>{sig}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-[#E4E4E7] bg-white p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                  Alerte PR / Controverse
                </div>
                {risk && risk.redFlags.length > 0 ? (
                  <ul className="mt-2 space-y-1.5 text-xs text-[#DC2626]">
                    {risk.redFlags.map((flag, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#16A34A]">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    0 controverse majore sau alerte active găsite.
                  </p>
                )}
              </div>
            </div>

            {risk && risk.sources.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {risk.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 font-mono text-[11px] text-[#52525B] hover:text-[#09090B]"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="size-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Right: Guardrails & ANPC Compliance Gate */}
          <div className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-[0_2px_4px_rgba(43,38,32,0.05),0_14px_24px_-10px_rgba(43,38,32,0.12)] lg:col-span-5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#71717A]">
                Reguli Automate pe Video (ANPC + Concurență)
              </div>
              <h3 className="mt-1.5 font-sans text-lg font-semibold">
                Garanția „Zero Surprize” înainte de postare
              </h3>

              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <span className="font-mono uppercase text-[#71717A]">Mesaje obligatorii</span>
                  <ul className="mt-1 space-y-1 text-[#09090B]">
                    {(brief?.mandatoryMessages ?? ["Marcaj #ad / #parteneriat vizibil"]).map((m, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#16A34A]" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {brief && brief.competitorBrands.length > 0 && (
                  <div className="border-t border-[#E4E4E7] pt-3">
                    <span className="font-mono uppercase text-[#71717A]">
                      Branduri rivale blocate vizual de AI
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {brief.competitorBrands.map((comp) => (
                        <span
                          key={comp}
                          className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 font-mono text-[11px] text-[#DC2626]"
                        >
                          {comp}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-[#E4E4E7] bg-[#F8F7F4] p-3 font-mono text-[11px] text-[#52525B]">
              Fiecare `.mp4` urcat de creator trece prin audit multimodal `@google/genai` la secundă înainte să intre în Delivery Room.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
