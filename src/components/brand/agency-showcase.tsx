"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import { AgencyWordmark } from "@/components/pitch/agency-wordmark";
import {
  formatCampaignStatusRo,
  getCreatorPortraitSrc,
  getFallbackCampaignsByAgency,
  getPublicCreators,
  readAgencyCookieClient,
  resolveAgencyClient,
  simulateBudgetMix,
} from "@/components/pitch/pitch-fallback-data";
import type { Campaign, CreatorProfile, Niche } from "@/types/schema";
import { AI_LABEL } from "@/types/schema";

const NICHE_LABELS: Record<Niche, string> = {
  music: "Muzică & Festival",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Sport & Fitness",
  food_street: "Street Culture",
  comedy: "Comedie & Sketch",
  beauty_lifestyle: "Beauty & Lifestyle",
};

function getCampaignHeroVisualSrc(campaign: Campaign): string | null {
  const key = `${campaign.pitchSlug ?? ""} ${campaign.brandName}`.toLowerCase();
  if (key.includes("lumina")) return "/assets/lumina-hero.jpg";
  if (key.includes("voltz")) return "/assets/voltz-hero.jpg";
  return null;
}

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
  const [liveCampaignsByAgency, setLiveCampaignsByAgency] = useState<Record<string, Campaign[]>>({});
  const publicRoster = liveCreatorsByAgency[agency.id] ?? getPublicCreators(agency.id);

  useEffect(() => {
    let active = true;
    const loadAgencyData = async () => {
      try {
        const [creatorsRes, campaignsRes] = await Promise.all([
          fetch(`/api/creators?agencyId=${encodeURIComponent(agency.id)}`),
          fetch(`/api/campaigns?agencyId=${encodeURIComponent(agency.id)}`),
        ]);
        if (creatorsRes.ok) {
          const json = (await creatorsRes.json()) as { creators?: CreatorProfile[] };
          if (active && Array.isArray(json.creators)) {
            setLiveCreatorsByAgency((prev) => ({
              ...prev,
              [agency.id]: json.creators!,
            }));
          }
        }
        if (campaignsRes.ok) {
          const json = (await campaignsRes.json()) as { campaigns?: Campaign[] };
          if (active && Array.isArray(json.campaigns)) {
            setLiveCampaignsByAgency((prev) => ({
              ...prev,
              [agency.id]: json.campaigns!,
            }));
          }
        }
      } catch {
        // Retain agency-scoped fallback fixtures seamlessly if offline
      }
    };
    void loadAgencyData();
    return () => {
      active = false;
    };
  }, [agency.id]);

  const fallbackCampaigns = getFallbackCampaignsByAgency(agency.id);
  const fallbackById = new Map(fallbackCampaigns.map((c) => [c.id, c]));
  const agencyCampaigns = liveCampaignsByAgency[agency.id] ?? fallbackCampaigns;
  const primaryCampaign = agencyCampaigns[0] ?? null;
  const secondaryCampaign = agencyCampaigns[1] ?? null;
  const primaryPitchUrl = primaryCampaign
    ? `${ROUTES.pitch(primaryCampaign.pitchSlug ?? primaryCampaign.id)}?budget=${primaryCampaign.budgetEur}`
    : null;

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
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-black text-white">
      {/* Studio Noir Showcase Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-black py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 74% 38%, ${accentColor}1E, transparent 58%)`,
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="flex items-center gap-3">
              <AgencyWordmark slug={agency.slug} name={agency.name} className="h-7 w-auto" />
              <span className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                (01) • Parteneriate Branduri
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <Link
                href={ROUTES.agency}
                className="rounded-full bg-[#15161C] px-3.5 py-1.5 text-white/75 transition-colors hover:bg-white hover:text-black"
              >
                Workspace Agenție
              </Link>
              <Link
                href={ROUTES.creator}
                className="rounded-full bg-[#15161C] px-3.5 py-1.5 text-white/75 transition-colors hover:bg-white hover:text-black"
              >
                Portal Creator
              </Link>
            </div>
          </div>

          <div className="mt-12 grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                Selecție pe public unic • Pre-check ANPC inclus
              </p>
              <h1 className="mt-4 text-[clamp(42px,5.8vw,86px)] font-medium leading-[0.95] tracking-[-0.04em]">
                <span className="block text-white">Mixuri de creatori.</span>
                <span className="block text-white/35">Plătiți o dată per fan.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-[17px]">
                Alegem artiștii care nu se canibalizează pe același public, pregătim scenariile și verificăm fiecare cadru înainte să iasă live.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRef(null);
                    setModalOpen(true);
                    if (dialogRef.current && !dialogRef.current.open) {
                      dialogRef.current.showModal();
                    }
                  }}
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
                >
                  <Send className="size-3.5" />
                  <span>Cere o Propunere</span>
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
                </button>

                {primaryPitchUrl ? (
                  <Link
                    href={primaryPitchUrl}
                    className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
                  >
                    <span>Exemplu Pitch Live</span>
                    <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                  </Link>
                ) : (
                  <Link
                    href={ROUTES.agency}
                    className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
                  >
                    <span>Workspace Agenție</span>
                    <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                  </Link>
                )}
              </div>
            </div>

            {/* Right: Agency-Scoped Studio Noir Campaigns or Clean Empty State */}
            <div className="lg:col-span-5">
              {agencyCampaigns.length === 0 ? (
                <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-8">
                  <div>
                    <div
                      className="font-mono text-[10px] uppercase tracking-[0.06em]"
                      style={{ color: accentColor }}
                    >
                      {agency.name} • Vitrină Campanii
                    </div>
                    <h2 className="mt-3 text-2xl font-medium leading-tight tracking-[-0.03em] text-white">
                      Încă nu există campanii publice pentru {agency.name}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-white/60">
                      Portofoliul de {publicRoster.length} creatori verificați este pregătit mai jos. Generează primul brief și pitch interactiv din Workspace.
                    </p>
                  </div>
                  <div className="mt-6">
                    <Link
                      href={ROUTES.agency}
                      className="group inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-medium text-black transition-opacity hover:opacity-90"
                    >
                      <span>Creează prima campanie</span>
                      <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className={secondaryCampaign ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-4"}>
                  {[primaryCampaign, secondaryCampaign].filter(Boolean).map((campaignItem, idx) => {
                    const camp = campaignItem!;
                    const detail = fallbackById.get(camp.id);
                    const sim = detail ? simulateBudgetMix(detail, detail.budgetEur) : null;
                    const pitchHref = `${ROUTES.pitch(camp.pitchSlug ?? camp.id)}?budget=${camp.budgetEur}`;
                    const visualSrc = getCampaignHeroVisualSrc(camp);
                    const badgeLabel = sim
                      ? idx === 0
                        ? `${camp.budgetEur.toLocaleString("ro-RO")} € • +${sim.efficiencyGainPct}% REACH`
                        : `${camp.budgetEur.toLocaleString("ro-RO")} € • ${Math.round(sim.optimizedOverlapPct * 100)}% OVERLAP`
                      : `${camp.budgetEur.toLocaleString("ro-RO")} € • ${formatCampaignStatusRo(camp.status)}`;
                    return (
                      <Link
                        key={camp.id}
                        href={pitchHref}
                        className={`group relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0C10] ${
                          secondaryCampaign ? "aspect-[3/4]" : "aspect-[4/3]"
                        } ${idx === 1 ? "mt-6" : ""}`}
                      >
                        {visualSrc ? (
                          <Image
                            src={visualSrc}
                            alt={`${camp.brandName} pitch preview`}
                            fill
                            priority={idx === 0}
                            sizes={secondaryCampaign ? "(max-width: 1024px) 50vw, 22vw" : "(max-width: 1024px) 100vw, 40vw"}
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0"
                            style={{
                              background: `radial-gradient(circle at 50% 32%, ${accentColor}33, #0B0C10 72%)`,
                            }}
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4">
                          <div
                            className="font-mono text-[10px] tabular-nums"
                            style={{ color: idx === 1 && sim ? "#4ADE80" : accentColor }}
                          >
                            {badgeLabel}
                          </div>
                          <div className="mt-0.5 text-lg font-medium tracking-[-0.02em] text-white">
                            {camp.brandName}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                Creatori în portofoliu
              </div>
              <div className="mt-2 text-4xl font-medium tabular-nums tracking-[-0.03em] text-white">
                {publicRoster.length}
              </div>
            </div>
            <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                Overlap economisit
              </div>
              <div
                className="mt-2 text-4xl font-medium tabular-nums tracking-[-0.03em]"
                style={{ color: accentColor }}
              >
                -35%
              </div>
            </div>
            <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
                Audit legal video
              </div>
              <div className="mt-2 text-4xl font-medium tabular-nums tracking-[-0.03em] text-[#4ADE80]">
                100%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Studio Noir Talent Portfolio — strictly NO private fees */}
      <section className="relative bg-black py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
            <div>
              <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
                Portofoliu {agency.name}
              </h2>
              <p className="mt-2 text-sm text-white/60">
                Tarifele sunt confidențiale și apar exclusiv în oferta dedicată campaniei tale.
              </p>
            </div>
            <div className="flex flex-col items-start gap-1.5 sm:items-end">
              <span className="font-mono text-[11px] uppercase tracking-[0.04em] tabular-nums text-white/50">
                Talente ……… (02)
              </span>
              <span className="rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-[10px] text-white/50">
                {AI_LABEL} • Art. 9.5 GDPR
              </span>
            </div>
          </div>

          {/* Niche pill tabs */}
          <div className="flex flex-wrap gap-2 pb-6">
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
                  className={`rounded-full px-4 py-1.5 font-mono text-xs transition-colors ${
                    active
                      ? "bg-white font-medium text-black"
                      : "bg-[#15161C] text-white/65 hover:bg-white hover:text-black"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {filteredRoster.length === 0 ? (
            <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-10 text-center">
              <p className="text-sm text-white/65">
                Niciun creator în această nișă pentru {agency.name}.
              </p>
              {nicheFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setNicheFilter("all")}
                  className="mt-4 rounded-full bg-[#15161C] px-4 py-1.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
                >
                  Arată toate nișele
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                    className="group relative aspect-[3/4] overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0C10] text-white"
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
                      <div className="flex h-full w-full items-center justify-center bg-[#0B0C10] text-4xl font-medium text-white/60">
                        {initials}
                      </div>
                    )}

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-transparent"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-2 p-4 font-mono text-[10px]">
                      <span className="rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 uppercase tracking-[0.04em] text-white/80 backdrop-blur-md">
                        {NICHE_LABELS[c.niche]}
                      </span>
                      <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2 py-0.5 tabular-nums text-[#4ADE80] backdrop-blur-md">
                        {c.brandSafetyScore}
                      </span>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 z-10 p-5">
                      <div className="text-xl font-medium leading-tight tracking-[-0.02em]">
                        {c.fullName}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-white/55">{c.handle}</div>
                      {c.bioSummary && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/70">
                          {c.bioSummary}
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.1] pt-3 font-mono text-xs">
                        <span className="tabular-nums text-white">
                          {Math.round(c.followers / 1000)}K fani
                        </span>
                        <span className="tabular-nums" style={{ color: accentColor }}>
                          {(c.engagementRate * 100).toFixed(1)}% ER
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Native Accessible B2B Lead Modal (<dialog> styled in Studio Noir) */}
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
        className="m-auto w-full max-w-lg rounded-[28px] border border-white/15 bg-[#0B0C10] p-7 text-white shadow-2xl overscroll-contain backdrop:overflow-hidden backdrop:bg-black/80 backdrop:backdrop-blur-md backdrop:overscroll-contain"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.04em] text-white/50">
              Solicitare ofertă B2B
            </div>
            <h1 id="lead-dialog-title" className="mt-1 text-2xl font-medium tracking-[-0.03em]">
              Cere o propunere personalizată
            </h1>
          </div>
          <button
            type="button"
            aria-label="Închide"
            onClick={() => setModalOpen(false)}
            className="flex size-9 items-center justify-center rounded-full bg-[#15161C] text-white/70 hover:bg-white hover:text-black"
          >
            <X className="size-4" />
          </button>
        </div>

        {submittedRef ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-[#4ADE80]" />
            <h2 className="mt-3 text-2xl font-medium tracking-[-0.03em]">
              Cerere înregistrată ({submittedRef})
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-white/65">
              Managerul {agency.name} a primit detaliile și va genera link-ul privat de Pitch.
            </p>
            <div className="mt-6 flex justify-center">
              {primaryPitchUrl ? (
                <Link
                  href={primaryPitchUrl}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-medium text-black"
                >
                  <Sparkles className="size-3.5" style={{ color: accentColor }} />
                  Vezi un Pitch generat live
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-medium text-black"
                >
                  Înapoi la vitrină
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleLeadSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block font-mono text-[11px] uppercase text-white/55">
                Nume Companie / Brand
              </label>
              <input
                required
                autoFocus
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="ex. VOLTZ Beverage SRL"
                className="mt-1.5 w-full rounded-full border border-white/15 bg-[#15161C] px-4 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-white/55">
                Email de Business
              </label>
              <input
                required
                type="email"
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                placeholder="marketing@brand.ro"
                className="mt-1.5 w-full rounded-full border border-white/15 bg-[#15161C] px-4 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-white/55">
                Buget Estimativ
              </label>
              <select
                value={budgetTier}
                onChange={(e) => setBudgetTier(e.target.value)}
                className="mt-1.5 w-full rounded-full border border-white/15 bg-[#15161C] px-4 py-2.5 text-sm text-white outline-none focus:border-white/40"
              >
                <option className="bg-[#0B0C10]">5.000 € – 10.000 €</option>
                <option className="bg-[#0B0C10]">10.000 € – 25.000 €</option>
                <option className="bg-[#0B0C10]">25.000 €+</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-white/55">
                Obiectiv &amp; Produs (pe scurt)
              </label>
              <textarea
                rows={2}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Lansare produs nou pe public 18–26 ani, fără overlap..."
                className="mt-1.5 w-full rounded-[20px] border border-white/15 bg-[#15161C] px-4 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:border-white/40"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-white/50">
                <ShieldCheck className="size-3.5 text-[#4ADE80]" />
                Zero upload public de fișiere
              </span>
              <button
                type="submit"
                className="min-h-[44px] rounded-full bg-white px-6 py-2.5 text-xs font-medium uppercase tracking-[0.04em] text-black transition-opacity hover:opacity-90"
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
