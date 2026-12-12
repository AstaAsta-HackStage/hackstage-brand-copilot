"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import {
  getAllFallbackCampaigns,
  resolveAgencyClient,
} from "@/components/pitch/pitch-fallback-data";
import type { CreatorProfile, Niche } from "@/types/schema";

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

function uniquePublicCreators(): CreatorProfile[] {
  const seen = new Map<string, CreatorProfile>();
  for (const camp of getAllFallbackCampaigns()) {
    for (const cc of camp.creators) {
      if (cc.creator && !seen.has(cc.creator.id)) {
        seen.set(cc.creator.id, cc.creator);
      }
    }
  }
  return Array.from(seen.values());
}

export function AgencyShowcase() {
  const params = useSearchParams();
  const agency = resolveAgencyClient(params.get(QUERY_KEYS.agency));
  const accentColor = agency.primaryColor || "#2563EB";
  const publicRoster = uniquePublicCreators();

  const [modalOpen, setModalOpen] = useState(false);
  const [company, setCompany] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [budgetTier, setBudgetTier] = useState("10.000 € – 25.000 €");
  const [goal, setGoal] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !workEmail.trim()) return;
    const refId = `REQ-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(refId);
  };

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#F8F7F4] text-[#09090B]">
      {/* Dark Architectural Editorial Storefront Hero */}
      <section className="relative overflow-hidden bg-[#070B14] py-16 text-[#F4EFE6] sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-8"
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="border-r border-[#F4EFE6]/[0.06] first:border-l" />
          ))}
        </div>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F4EFE6]/15 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: accentColor }} />
              <span className="font-mono text-xs uppercase tracking-[0.12em] text-[#C6A87D]">
                {agency.name} · Vitrină Publică Branduri
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs">
              <Link href={ROUTES.agency} className="text-[#9BA3B4] hover:text-[#F4EFE6]">
                Login Agenție →
              </Link>
              <Link href={ROUTES.creator} className="text-[#9BA3B4] hover:text-[#F4EFE6]">
                Portal Creator →
              </Link>
            </div>
          </div>

          <div className="mt-10 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#C6A87D]">
              AI Deal-Maker · Zero Audiență Dublată · ANPC Verified
            </p>
            <h1 className="mt-3 font-serif text-4xl font-medium leading-[1.05] tracking-tight sm:text-6xl">
              Campanii cu creatori construite pe matematică, nu pe presupuneri.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#9BA3B4] sm:text-lg">
              Îți construim mixul optim de artiști și influenceri fără fani plătiți de două ori, livrăm concepte audio-video pregătite și verificăm automat fiecare clip pentru conformitate ANPC.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  setModalOpen(true);
                }}
                className="inline-flex min-h-12 items-center gap-2 rounded-[2px] bg-[#F4EFE6] px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[#070B14] transition-opacity hover:opacity-90"
              >
                <Send className="size-3.5" />
                Cere o Propunere
              </button>

              <Link
                href={`${ROUTES.pitch("voltz-energy")}?budget=15000`}
                className="inline-flex min-h-12 items-center gap-2 rounded-[2px] border border-[#F4EFE6]/25 px-5 py-3 font-mono text-xs uppercase tracking-[0.08em] text-[#F4EFE6] hover:bg-[#F4EFE6]/10"
              >
                Vezi Exemplu Pitch Live
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-3 border-y border-[#F4EFE6]/15">
            <div className="border-r border-[#F4EFE6]/15 py-4 pr-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Creatori Activi
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums">150+</div>
            </div>
            <div className="border-r border-[#F4EFE6]/15 px-3 py-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Overlap Mediu Salvat
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#D4A36A]">
                -35%
              </div>
            </div>
            <div className="py-4 pl-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Audit Legal Video
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums">100%</div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Roster Preview — strictly NO private rates */}
      <section className="relative bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
                Portofoliu Public · Tarife confidențiale disponibile doar în oferta dedicată
              </p>
              <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
                Selecție de talente din rosterul {agency.name}
              </h2>
            </div>
            <span className="font-mono text-xs text-[#71717A]">
              Date sintetice conform Art. 9.5 GDPR
            </span>
          </div>

          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {publicRoster.map((c) => (
              <article
                key={c.id}
                className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-[#F8F7F4] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-sans text-base font-semibold">{c.fullName}</h3>
                      <p className="font-mono text-xs text-[#71717A]">{c.handle}</p>
                    </div>
                    <span className="rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#16A34A]">
                      Safety {c.brandSafetyScore}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs font-medium" style={{ color: accentColor }}>
                    {NICHE_LABELS[c.niche]}
                  </p>
                  <p className="mt-1.5 text-sm text-[#52525B]">{c.bioSummary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7] pt-3 font-mono text-xs">
                  <span className="tabular-nums text-[#09090B]">
                    {Math.round(c.followers / 1000)}K urmăritori
                  </span>
                  <span className="tabular-nums text-[#71717A]">
                    {(c.engagementRate * 100).toFixed(1)}% engagement
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Safe B2B Lead Modal (strictly NO public PDF upload / NO public AI token burn) */}
      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#070B14]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-[#E4E4E7] bg-white p-6 text-[#09090B] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E4E4E7] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#71717A]">
                  Cerere B2B Protejată · Fără upload public de fișiere
                </div>
                <h3 className="mt-1 font-sans text-lg font-semibold">
                  Cere o Propunere Personalizată
                </h3>
              </div>
              <button
                type="button"
                aria-label="Închide"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[#71717A] hover:bg-[#F8F7F4]"
              >
                <X className="size-4" />
              </button>
            </div>

            {submittedRef ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto size-10 text-[#16A34A]" />
                <h4 className="mt-3 font-sans text-lg font-semibold">
                  Cerere înregistrată ({submittedRef})
                </h4>
                <p className="mx-auto mt-2 max-w-sm text-sm text-[#52525B]">
                  Managerul {agency.name} a primit cererea ta și va genera link-ul privat de Pitch după verificarea brief-ului.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <Link
                    href={`${ROUTES.pitch("voltz-energy")}?budget=15000`}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white"
                  >
                    <Sparkles className="size-3.5" />
                    Vezi cum arată un Pitch generat
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#52525B]">
                    Nume Companie / Brand
                  </label>
                  <input
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="ex. VOLTZ Beverage SRL"
                    className="mt-1 w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#52525B]">
                    Email de Business
                  </label>
                  <input
                    required
                    type="email"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="marketing@brand.ro"
                    className="mt-1 w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#52525B]">
                    Buget Estimativ
                  </label>
                  <select
                    value={budgetTier}
                    onChange={(e) => setBudgetTier(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm"
                  >
                    <option>5.000 € – 10.000 €</option>
                    <option>10.000 € – 25.000 €</option>
                    <option>25.000 €+</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[#52525B]">
                    Obiectiv &amp; Produs (pe scurt)
                  </label>
                  <textarea
                    rows={2}
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="Lansare produs nou pe public 18–26 ani, fără overlap..."
                    className="mt-1 w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#71717A]">
                    <ShieldCheck className="size-3.5 text-[#16A34A]" />
                    Zero date personale stocate public
                  </span>
                  <button
                    type="submit"
                    style={{ backgroundColor: accentColor }}
                    className="rounded-lg px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Trimite Cererea
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
