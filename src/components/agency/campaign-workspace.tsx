"use client";
/**
 * A2 · Deal & Overlap Workspace (+ A3 QA Gate tab shell).
 * Left 62 %: KPI band + overlap graph + live budget slider. Right 38 %: Exa risk + selected creators + 1 CTA.
 */
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useMemo, useState } from "react";
import { cn, formatCompact, formatEur } from "@/lib/utils";
import type { CampaignDetail, BrandStatus, CampaignStatus, MatchResponse, OfferStatus, OverlapGraphData } from "@/types/schema";
import { KpiStrip } from "./kpi-strip";
import { AiBadge } from "./ai-badge";
import { NICHE_LABEL, STATUS_LABEL, STATUS_TONE, card, display, eyebrow, creatorInitials, withAgency } from "./labels";
import { OverlapGraph } from "./overlap-graph";
import { QaGate } from "./qa-gate";
import { RiskCard } from "./risk-card";
import { graphCreatorReach, simulateMix } from "./simulate-mix";
import { useQaDeliverables } from "./use-qa-deliverables";

const TABS = ["deal", "qa"] as const;
type View = "optimized" | "naive";

async function sendToBrand(id: string): Promise<CampaignStatus> {
  const res = await fetch(`/api/campaigns/${id}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "sent_to_brand" }),
  });
  if (!res.ok) {
    // P2 errors are short Romanian sentences, safe to show as they are (SYNC_LOG 18:21)
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "");
  }
  return "sent_to_brand";
}

/** One /api/match per campaign per page load (React dev double-runs effects; each run costs ~25 s of Gemini). */
const matchRequests = new Map<string, Promise<MatchResponse>>();

function requestMatch(campaign: CampaignDetail): Promise<MatchResponse> {
  let p = matchRequests.get(campaign.id);
  if (!p) {
    p = fetch("/api/match", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agencyId: campaign.agencyId,
        campaignId: campaign.id,
        brief: campaign.brief,
        budgetEur: campaign.budgetEur,
        maxCreators: 4,
        persist: true,
      }),
    }).then(async (res) => {
      if (!res.ok) throw new Error(`match ${res.status}`);
      return (await res.json()) as MatchResponse;
    });
    p.catch(() => matchRequests.delete(campaign.id)); // allow "Reîncearcă" after a failure
    matchRequests.set(campaign.id, p);
  }
  return p;
}

/** A fresh draft from /api/brief has no graph yet: run P3's optimizer once and persist it (creators + concepts). */
function useAutoMatch(campaign: CampaignDetail) {
  const router = useRouter();
  const needed = !campaign.matchSummary && Boolean(campaign.brief);
  const [graph, setGraph] = useState<OverlapGraphData | null>(campaign.matchSummary);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!needed || !campaign.brief) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await requestMatch(campaign);
        if (cancelled) return;
        setGraph(data.graph);
        router.refresh(); // reload creators + concepts the route just saved
      } catch {
        if (!cancelled) setError("Nu am putut calcula mixul de creatori. Încearcă din nou.");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- campaign is a server prop; id identifies it
  }, [needed, attempt, campaign.id, router]);

  return {
    graph: campaign.matchSummary ?? graph,
    error,
    retry: () => {
      setError(null);
      setAttempt((a) => a + 1);
    },
  };
}

/** The creator's answer to the offer (Ofertele mele); "pending" is not shown: it hasn't been sent yet. */
const OFFER_BADGE: Partial<Record<OfferStatus, { text: string; tone: string }>> = {
  sent: { text: "Trimis", tone: "border-white/[0.12] bg-white/[0.05] text-white/70" },
  accepted: { text: "Acceptat", tone: "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]" },
  declined: { text: "Refuzat", tone: "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]" },
};

/** The brand's call on each proposed creator (pitch, Round 2); shown once the campaign has gone to the brand. */
const BRAND_BADGE: Record<BrandStatus, { text: string; tone: string }> = {
  pending: { text: "Brand: de decis", tone: "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]" },
  approved: { text: "Brand: acceptat", tone: "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]" },
  rejected: { text: "Brand: refuzat", tone: "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]" },
};

export function CampaignWorkspace({ campaign, agencySlug }: { campaign: CampaignDetail; agencySlug?: string }) {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("deal"));
  const [view, setView] = useState<View>("optimized");
  const [budget, setBudget] = useState(campaign.budgetEur);
  const [status, setStatus] = useState<CampaignStatus>(campaign.status);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const match = useAutoMatch(campaign);
  const graph = match.graph;
  const mix = useMemo(() => (graph ? simulateMix(graph, campaign.budgetEur, budget) : null), [graph, campaign.budgetEur, budget]);
  // the Clasic/Optimizat toggle drives the KPIs, the graph and the creator list together
  const shown = view === "naive" ? (graph?.naiveMix ?? null) : mix;
  const shownIds = shown?.creatorIds ?? [];
  const qa = useQaDeliverables(campaign.id, campaign.deliverables, (c) => setStatus(c.status));
  const toReview = qa.items.filter((d) => d.status === "uploaded" || d.status === "ai_checked").length;

  const minBudget = Math.max(1_000, Math.round((campaign.budgetEur * 0.3) / 500) * 500);
  const maxBudget = Math.round((campaign.budgetEur * 2) / 500) * 500;

  async function onSend() {
    setSendError(null);
    setSending(true);
    try {
      setStatus(await sendToBrand(campaign.id));
    } catch (err) {
      setSendError((err instanceof Error && err.message) || "Nu am putut trimite acum. Încearcă din nou în câteva secunde.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-4 py-6 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link href={withAgency("/agency", agencySlug)} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-full px-2 text-sm text-white/60 hover:text-white">
            <ArrowLeft className="size-4" /> Campanii
          </Link>
          <div className="flex items-center gap-3">
            <h1 className={cn(display, "text-3xl font-semibold")}>{campaign.brandName}</h1>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_TONE[status])}>{STATUS_LABEL[status]}</span>
          </div>
          {campaign.brief && (
            <div className="flex max-w-2xl flex-col gap-2">
              <p className="text-sm text-white/70">{campaign.brief.objective}</p>
              <AiBadge />
            </div>
          )}
        </div>
        <nav className="flex w-full gap-1 rounded-full bg-[#15161C] p-1 text-sm sm:w-auto" aria-label="Secțiuni campanie">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 transition-colors sm:flex-none",
                tab === t ? "bg-white/95 font-medium text-black" : "text-white/70 hover:text-white",
              )}
            >
              {t === "deal" ? "Mix & audiență" : "Verificare clipuri"}
              {t === "qa" && toReview > 0 && (
                <span className="rounded-full bg-brand px-1.5 font-[family-name:var(--font-ls-mono)] text-[11px] text-brand-foreground tabular-nums">{toReview}</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      {tab === "qa" ? (
        <QaGate items={qa.items} creators={campaign.creators} live={qa.live} freshIds={qa.freshIds} onSetStatus={qa.setStatus} />
      ) : !graph || !mix ? (
        <section className={cn(card, "flex items-center gap-3 p-8 text-sm text-white/70")}>
          {!campaign.brief ? (
            "Campania nu are încă un brief."
          ) : match.error ? (
            <>
              <span className="text-[#F87171]">{match.error}</span>
              <button type="button" onClick={match.retry} className="text-[color-mix(in_oklab,var(--brand),white_45%)] hover:underline">
                Reîncearcă
              </button>
            </>
          ) : (
            <>
              <Loader2 className="size-4 animate-spin text-[color-mix(in_oklab,var(--brand),white_45%)]" /> Calculăm mixul de creatori fără audiență dublată… (~30 s)
            </>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[62fr_38fr]">
          {/* ---------- Left: KPI + graph + budget ---------- */}
          <section className={cn(card, "flex flex-col gap-4 p-5")}>
            <KpiStrip mix={shown ?? mix} naive={graph.naiveMix} />
            {/* Budget simulator sits right under the KPIs it drives, so it stays above the fold at 1440×900 */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[20px] bg-[#15161C] px-3 py-2">
              <label htmlFor="budget" className={cn(eyebrow, "shrink-0")}>
                Simulare buget live
              </label>
              <span className="hidden w-16 shrink-0 text-right font-[family-name:var(--font-ls-mono)] text-[11px] tabular-nums text-white/55 sm:inline">{formatEur(minBudget)}</span>
              <input
                id="budget"
                type="range"
                min={minBudget}
                max={maxBudget}
                step={500}
                value={budget}
                onChange={(e) => {
                  setBudget(Number(e.target.value));
                  setView("optimized");
                }}
                className="h-11 min-w-[140px] flex-1 accent-[var(--brand)]"
              />
              <span className="hidden w-16 shrink-0 font-[family-name:var(--font-ls-mono)] text-[11px] tabular-nums text-white/55 sm:inline">{formatEur(maxBudget)}</span>
              <span className="w-24 shrink-0 text-right font-[family-name:var(--font-ls-mono)] text-sm font-medium tabular-nums">{formatEur(budget)}</span>
              {budget !== campaign.budgetEur && (
                <button type="button" onClick={() => setBudget(campaign.budgetEur)} className="shrink-0 text-xs text-[color-mix(in_oklab,var(--brand),white_45%)] hover:underline">
                  resetează
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={eyebrow}>Suprapunere audiență între creatori</p>
              <div className="flex gap-1 rounded-full bg-white/[0.06] p-0.5 text-xs" role="group" aria-label="Mix afișat">
                {(["naive", "optimized"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => setView(v)}
                    className={cn("min-h-10 rounded-full px-3", view === v ? "bg-white/95 font-medium text-black" : "text-white/60 hover:text-white")}
                  >
                    {v === "naive" ? "Clasic · cei mai mari" : "Optimizat · reach unic"}
                  </button>
                ))}
              </div>
            </div>

            <OverlapGraph graph={graph} brandName={campaign.brandName} activeIds={shownIds} />

          </section>

          {/* ---------- Right: risk + creators + CTA ---------- */}
          <aside className="flex flex-col gap-6">
            <RiskCard risk={campaign.risk} />

            <section className={cn(card, "flex flex-col gap-3 p-4")}>
              <div className="flex items-baseline justify-between">
                <p className={eyebrow}>Creatori selectați</p>
                <span className="font-[family-name:var(--font-ls-mono)] text-xs tabular-nums text-white/55">
                  {formatEur((shown ?? mix).totalCostEur)} / {formatEur(budget)}
                </span>
              </div>
              <ul className="flex flex-col divide-y divide-white/[0.06]">
                {shownIds.map((id) => {
                  const c = graph.nodes.find((n) => n.id === id);
                  if (!c) return null;
                  const proposed = campaign.creators.find((cc) => cc.creatorId === id);
                  const badge = proposed && OFFER_BADGE[proposed.offerStatus];
                  const brandBadge = proposed && campaign.status !== "draft" ? BRAND_BADGE[proposed.brandStatus ?? "pending"] : null;
                  return (
                    <li key={id} className="flex items-center gap-3 py-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-[color-mix(in_oklab,var(--brand),white_45%)]">
                        {creatorInitials(c.id, c.label)}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={cn(display, "truncate text-sm font-medium")}>{c.label}</span>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/55">
                          {NICHE_LABEL[c.niche]}
                          {brandBadge && (
                            <span className={cn("whitespace-nowrap rounded-full border px-2 py-px text-[11px] font-medium", brandBadge.tone)}>{brandBadge.text}</span>
                          )}
                          {badge && (
                            <span className={cn("whitespace-nowrap rounded-full border px-2 py-px text-[11px] font-medium", badge.tone)}>{badge.text}</span>
                          )}
                        </span>
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="font-[family-name:var(--font-ls-mono)] text-sm tabular-nums">{formatEur(c.rateEur)}</span>
                        <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tabular-nums text-white/55">
                          {formatCompact(graphCreatorReach(graph, id, shownIds))} unici
                        </span>
                      </span>
                    </li>
                  );
                })}
                {shownIds.length === 0 && <li className="py-3 text-sm text-white/55">Bugetul nu acoperă niciun creator.</li>}
              </ul>
            </section>

            {/* The single CTA: first in the right column on desktop (visible without scrolling, never over the list),
                last on phones (after the creators it sends). */}
            <div className="lg:order-first">
              {status === "draft" ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onSend}
                  disabled={sending || mix.creatorIds.length === 0}
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-medium text-brand-foreground transition-opacity disabled:opacity-50"
                >
                  {sending && <Loader2 className="size-4 animate-spin" />}
                  Generează Pitch & Trimite către Brand
                </button>
                {sendError && <p className="text-sm text-[#F87171]">{sendError}</p>}
              </div>
            ) : (
              campaign.pitchSlug && (
                <Link
                  href={`/pitch/${campaign.pitchSlug}`}
                  target="_blank"
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-medium text-brand-foreground"
                >
                  Deschide pagina de pitch <ExternalLink className="size-4" />
                </Link>
              )
            )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
