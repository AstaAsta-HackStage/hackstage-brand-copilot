"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import { AgencyWordmark } from "@/components/pitch/agency-wordmark";
import {
  getAllFallbackCampaigns,
  getCreatorPortraitSrc,
  getPublicCreators,
  readAgencyCookieClient,
  resolveAgencyClient,
  simulateBudgetMix,
} from "@/components/pitch/pitch-fallback-data";
import type { CreatorProfile, Niche } from "@/types/schema";
import { AI_LABEL } from "@/types/schema";

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

export function AgencyShowcase({
  initialAgencySlug,
}: {
  initialAgencySlug?: string;
} = {}) {
  const params = useSearchParams();
  const agency = resolveAgencyClient(
    params.get(QUERY_KEYS.agency) ?? initialAgencySlug ?? readAgencyCookieClient(),
  );
  const accentColor = agency.primaryColor || "#2563EB";
  const [liveCreatorsByAgency, setLiveCreatorsByAgency] = useState<Record<string, CreatorProfile[]>>({});
  const publicRoster = liveCreatorsByAgency[agency.id] ?? getPublicCreators(agency.id);

  useEffect(() => {
    let active = true;
    const loadCreators = async () => {
      try {
        const res = await fetch(`/api/creators?agencyId=${encodeURIComponent(agency.id)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { creators?: CreatorProfile[] };
        if (active && json.creators && json.creators.length > 0) {
          setLiveCreatorsByAgency((prev) => ({
            ...prev,
            [agency.id]: json.creators!,
          }));
        }
      } catch {
        // Retain fallback roster seamlessly if offline
      }
    };
    void loadCreators();
    return () => {
      active = false;
    };
  }, [agency.id]);

  const allCampaigns = getAllFallbackCampaigns();
  const agencyCampaigns = allCampaigns.filter((c) => c.agencyId === agency.id);
  const showcaseCampaigns = agencyCampaigns.length > 0 ? agencyCampaigns : allCampaigns;
  const primaryCampaign = showcaseCampaigns[0];
  const secondaryCampaign = showcaseCampaigns[1] ?? showcaseCampaigns[0];
  const primarySim = simulateBudgetMix(primaryCampaign, primaryCampaign.budgetEur);
  const secondarySim = simulateBudgetMix(secondaryCampaign, secondaryCampaign.budgetEur);
  const primaryPitchUrl = `${ROUTES.pitch(primaryCampaign.pitchSlug ?? primaryCampaign.id)}?budget=${primaryCampaign.budgetEur}`;
  const secondaryPitchUrl = `${ROUTES.pitch(secondaryCampaign.pitchSlug ?? secondaryCampaign.id)}?budget=${secondaryCampaign.budgetEur}`;

  const [nicheFilter, setNicheFilter] = useState<"all" | Niche>("all");
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [company, setCompany] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [budgetTier, setBudgetTier] = useState("10.000 € – 25.000 €");
  const [goal, setGoal] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const filteredRoster =
    nicheFilter === "all"
      ? publicRoster
      : publicRoster.filter((c) => c.niche === nicheFilter);

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !workEmail.trim()) return;
    setSubmittedRef(`REQ-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#F8F7F4] text-[#09090B]">
      {/* Dark Architectural Asymmetric Storefront Hero */}
      <section className="relative overflow-hidden bg-[#070B14] py-14 text-[#F4EFE6] sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-8"
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="border-r border-[#F4EFE6]/[0.05] first:border-l" />
          ))}
        </div>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F4EFE6]/15 pb-4">
            <div className="flex items-center gap-3">
              <AgencyWordmark slug={agency.slug} name={agency.name} className="h-7 w-auto" />
              <span className="font-mono text-xs tracking-wide text-[#C6A87D]">
                · Parteneriate Branduri
              </span>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs">
              <Link href={ROUTES.agency} className="text-[#9BA3B4] hover:text-[#F4EFE6]">
                Workspace Agenție
              </Link>
              <Link href={ROUTES.creator} className="text-[#9BA3B4] hover:text-[#F4EFE6]">
                Portal Creator
              </Link>
            </div>
          </div>

          <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-sm text-[#C6A87D]">
                Selecție de talente pe public unic · Pre-check ANPC inclus
              </p>
              <h1 className="mt-3 font-serif text-4xl font-medium leading-[1.04] tracking-tight sm:text-6xl">
                Mixuri de creatori fără fani plătiți de două ori.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#9BA3B4] sm:text-lg">
                Îți alegem artiștii care nu se canibalizează pe același public, pregătim scenariile și verificăm fiecare cadru înainte să iasă live.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRef(null);
                    setModalOpen(true);
                    if (dialogRef.current && !dialogRef.current.open) {
                      dialogRef.current.showModal();
                    }
                  }}
                  className="inline-flex min-h-12 items-center gap-2 rounded-[2px] bg-[#F4EFE6] px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#070B14] transition-opacity hover:opacity-90"
                >
                  <Send className="size-3.5" />
                  Cere o Propunere
                </button>

                <Link
                  href={primaryPitchUrl}
                  className="inline-flex min-h-12 items-center gap-2 rounded-[2px] border border-[#F4EFE6]/25 px-5 py-3 font-mono text-xs uppercase tracking-[0.08em] text-[#F4EFE6] hover:bg-[#F4EFE6]/10"
                >
                  Exemplu Pitch Live
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Right: Editorial Campaign Diptych showcasing real studio productions */}
            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              <Link
                href={primaryPitchUrl}
                className="group relative aspect-[3/4] overflow-hidden rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322]"
              >
                <Image
                  src="/assets/voltz-hero.jpg"
                  alt={`${primaryCampaign.brandName} pitch preview`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 50vw, 22vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/70 to-transparent p-3.5">
                  <div className="font-mono text-[10px] text-[#C6A87D]">
                    {primaryCampaign.budgetEur.toLocaleString("ro-RO")} € · +{primarySim.efficiencyGainPct}% REACH
                  </div>
                  <div className="font-serif text-lg font-medium">{primaryCampaign.brandName}</div>
                </div>
              </Link>

              <Link
                href={secondaryPitchUrl}
                className="group relative mt-6 aspect-[3/4] overflow-hidden rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322]"
              >
                <Image
                  src="/assets/lumina-hero.jpg"
                  alt={`${secondaryCampaign.brandName} pitch preview`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 50vw, 22vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/70 to-transparent p-3.5">
                  <div className="font-mono text-[10px] text-[#C6A87D]">
                    {secondaryCampaign.budgetEur.toLocaleString("ro-RO")} € · {Math.round(secondarySim.optimizedOverlapPct * 100)}% OVERLAP
                  </div>
                  <div className="font-serif text-lg font-medium">{secondaryCampaign.brandName}</div>
                </div>
              </Link>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-3 border-y border-[#F4EFE6]/15">
            <div className="border-r border-[#F4EFE6]/15 py-4 pr-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Creatori în portofoliu
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums">
                {publicRoster.length}
              </div>
            </div>
            <div className="border-r border-[#F4EFE6]/15 px-3 py-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Overlap mediu economisit
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums text-[#D4A36A]">
                -35%
              </div>
            </div>
            <div className="py-4 pl-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                Audit legal video
              </div>
              <div className="mt-1 font-serif text-3xl font-medium tabular-nums">100%</div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Architectural Roster Directory — strictly NO private fees & NO card clutter */}
      <section className="relative bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5">
            <div>
              <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
                Portofoliu de talente {agency.name}
              </h2>
              <p className="mt-1.5 text-sm text-[#52525B]">
                Tarifele și condițiile comerciale sunt confidențiale și apar exclusiv în oferta dedicată campaniei tale.
              </p>
            </div>
            <span className="font-mono text-xs text-[#71717A]">
              {AI_LABEL} · Date sintetice conform Art. 9.5 GDPR
            </span>
          </div>

          {/* Niche underline tabs */}
          <div className="flex flex-wrap gap-5 border-b border-[#E4E4E7]">
            {(
              [
                ["all", "Toate nișele"],
                ["music", "Muzică"],
                ["gaming_tech", "Gaming & Tech"],
                ["fitness_sports", "Sport"],
                ["food_street", "Street"],
                ["beauty_lifestyle", "Beauty"],
                ["comedy", "Comedie"],
              ] as const
            ).map(([key, label]) => {
              const active = nicheFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNicheFilter(key)}
                  style={active ? { borderBottomColor: accentColor } : undefined}
                  className={`border-b-2 py-3 font-mono text-xs transition-colors ${
                    active
                      ? "font-semibold text-[#09090B]"
                      : "border-transparent text-[#71717A] hover:text-[#09090B]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredRoster.map((c) => {
              const initials = c.fullName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const portraitSrc = getCreatorPortraitSrc(c.handle, c.avatarUrl, c.niche);
              return (
                <article
                  key={c.id}
                  className="group relative aspect-[3/4] overflow-hidden rounded-[2px] border border-[#E4E4E7] bg-[#070B14] text-[#F4EFE6]"
                >
                  {!brokenAvatars[c.id] ? (
                    <Image
                      src={portraitSrc}
                      alt={`${c.fullName} — portret editorial ${NICHE_LABELS[c.niche]}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      onError={() =>
                        setBrokenAvatars((prev) => ({ ...prev, [c.id]: true }))
                      }
                      className="object-cover object-top grayscale contrast-[1.04] transition-all duration-500 group-hover:scale-105 group-hover:grayscale-0"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#070B14] font-serif text-4xl font-medium text-[#C6A87D]">
                      {initials}
                    </div>
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070B14]/70 via-transparent to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/80 to-transparent"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2 p-3.5 font-mono text-[10px]">
                    <span className="rounded-[2px] border border-[#F4EFE6]/20 bg-[#070B14]/80 px-2 py-0.5 uppercase tracking-[0.06em] text-[#C6A87D] backdrop-blur-xs">
                      {NICHE_LABELS[c.niche]}
                    </span>
                    <span className="rounded-[2px] border border-[#F4EFE6]/15 bg-[#070B14]/80 px-2 py-0.5 tabular-nums text-[#86EFAC] backdrop-blur-xs">
                      Safety {c.brandSafetyScore}
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                    <div className="font-serif text-2xl font-medium leading-tight">
                      {c.fullName}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#9BA3B4]">{c.handle}</div>
                    {c.bioSummary && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#E2E4EA]/85">
                        {c.bioSummary}
                      </p>
                    )}
                    <div className="mt-3 flex items-center justify-between border-t border-[#F4EFE6]/15 pt-2.5 font-mono text-xs">
                      <span className="tabular-nums text-[#F4EFE6]">
                        {Math.round(c.followers / 1000)}K fani
                      </span>
                      <span className="tabular-nums text-[#D4A36A]">
                        {(c.engagementRate * 100).toFixed(1)}% ER
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Native Accessible B2B Lead Modal (<dialog> per Modern Web Guidance) */}
      <dialog
        ref={dialogRef}
        aria-labelledby="lead-dialog-title"
        onClose={() => setModalOpen(false)}
        onPointerDown={(e) => {
          pressedOutsideRef.current = dialogRef.current
            ? isOutsideDialog(e, dialogRef.current)
            : false;
        }}
        onPointerUp={(e) => {
          if (pressedOutsideRef.current && dialogRef.current && isOutsideDialog(e, dialogRef.current)) {
            setModalOpen(false);
          }
          pressedOutsideRef.current = false;
        }}
        className="m-auto w-full max-w-lg rounded-[2px] border border-[#E4E4E7] bg-white p-6 text-[#09090B] shadow-2xl overscroll-contain backdrop:overflow-hidden backdrop:bg-[#070B14]/75 backdrop:backdrop-blur-xs backdrop:overscroll-contain"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E4E7] pb-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
              Solicitare ofertă B2B
            </div>
            <h1 id="lead-dialog-title" className="mt-1 font-serif text-2xl font-medium">
              Cere o propunere personalizată
            </h1>
          </div>
          <button
            type="button"
            aria-label="Închide"
            onClick={() => setModalOpen(false)}
            className="rounded-[2px] p-1 text-[#71717A] hover:bg-[#F8F7F4]"
          >
            <X className="size-4" />
          </button>
        </div>

        {submittedRef ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-[#16A34A]" />
            <h2 className="mt-3 font-serif text-2xl font-medium">
              Cerere înregistrată ({submittedRef})
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[#52525B]">
              Managerul {agency.name} a primit detaliile și va genera link-ul privat de Pitch după analiza brief-ului.
            </p>
            <div className="mt-5 flex justify-center">
              <Link
                href={primaryPitchUrl}
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#070B14] px-5 py-2.5 font-mono text-xs font-medium text-[#F4EFE6]"
              >
                <Sparkles className="size-3.5 text-[#C6A87D]" />
                Vezi un Pitch generat live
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
                autoFocus
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="ex. VOLTZ Beverage SRL"
                className="mt-1 w-full rounded-[2px] border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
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
                className="mt-1 w-full rounded-[2px] border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[#52525B]">
                Buget Estimativ
              </label>
              <select
                value={budgetTier}
                onChange={(e) => setBudgetTier(e.target.value)}
                className="mt-1 w-full rounded-[2px] border border-[#E4E4E7] bg-white px-3 py-2 text-sm"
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
                className="mt-1 w-full rounded-[2px] border border-[#E4E4E7] px-3 py-2 text-sm outline-none focus:border-[#09090B]"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#71717A]">
                <ShieldCheck className="size-3.5 text-[#16A34A]" />
                Zero upload public de fișiere
              </span>
              <button
                type="submit"
                className="rounded-[2px] bg-[#070B14] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[#F4EFE6]"
              >
                Trimite cererea
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
