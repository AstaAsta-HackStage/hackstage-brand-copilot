"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import { ArrowLeft, CheckCircle2, Film, Layers, Volume2, VolumeX } from "lucide-react";
import type { CampaignDetail, CampaignStatus } from "@/types/schema";
import { ROUTES } from "@/lib/routes";
import {
  getAllFallbackCampaigns,
  resolveAgencyClient,
  resolveCampaignClient,
  simulateBudgetMix,
} from "./pitch-fallback-data";
import { PitchHero, playSoftClickTone } from "./pitch-hero";
import { BudgetSimulator } from "./budget-simulator";
import { CreatorRoster } from "./creator-roster";
import { BrandSafetyProof } from "./brand-safety-proof";
import { ConceptsStudio } from "./concepts-studio";
import { PitchQrFooter } from "./pitch-qr-footer";
import { DeliveryRoom } from "../brand/delivery-room";
import { useCampaignRealtimeSafe } from "./use-campaign-realtime-safe";

interface PitchClientProps {
  slug: string;
  isClientQrView: boolean;
  agencySlug?: string;
}

const TABS = ["proposal", "deliverables"] as const;

export function PitchClient({ slug, isClientQrView, agencySlug }: PitchClientProps) {
  const [campaign, setCampaign] = useState<CampaignDetail>(() => resolveCampaignClient(slug));
  const [statusOverride, setStatusOverride] = useState<CampaignStatus | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS).withDefault("proposal"),
  );

  const [budget, setBudget] = useQueryState(
    "budget",
    parseAsInteger.withDefault(campaign.budgetEur || 15000),
  );

  const fetchLiveCampaign = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns/${encodeURIComponent(slug)}?slug=${encodeURIComponent(slug)}`);
      if (!res.ok) return;
      const json = (await res.json()) as { campaign?: CampaignDetail };
      if (json.campaign) {
        setCampaign(json.campaign);
      }
    } catch {
      // Silently retain typed fallback until /api/campaigns/[id] is wired
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (active) await fetchLiveCampaign();
    };
    init();
    return () => {
      active = false;
    };
  }, [fetchLiveCampaign]);

  useCampaignRealtimeSafe(campaign.id, fetchLiveCampaign);

  const agency = resolveAgencyClient(agencySlug ?? campaign.agencyId);
  const accentColor = agency.primaryColor || "#2563EB";
  const effectiveStatus = statusOverride ?? campaign.status;
  const simulation = simulateBudgetMix(campaign, budget);
  const demoCampaigns = getAllFallbackCampaigns();

  const visibleDeliverablesCount = campaign.deliverables.filter((d) =>
    ["agency_approved", "brand_approved", "revision_requested"].includes(d.status),
  ).length;

  return (
    <div
      className={
        isClientQrView
          ? "fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-[#070B14]"
          : "min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#070B14]"
      }
    >
      {/* Single Unified Obsidian Header (replaces double-stacked hero bar) */}
      <div className="sticky top-0 z-40 border-b border-[#F4EFE6]/15 bg-[#070B14]/95 px-4 py-3 text-[#F4EFE6] backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {!isClientQrView && (
              <Link
                href={ROUTES.brand}
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#F4EFE6]/20 px-2.5 py-1 font-mono text-[11px] text-[#9BA3B4] hover:text-[#F4EFE6]"
              >
                <ArrowLeft className="size-3" />
                Portal
              </Link>
            )}
            <div className="flex items-center gap-2">
              <span
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <span className="font-mono text-xs tracking-wide text-[#F4EFE6]">
                {agency.name} × <strong>{campaign.brandName}</strong>
              </span>
            </div>
            {!isClientQrView && (
              <div className="hidden items-center gap-1 md:flex">
                {demoCampaigns.map((c) => {
                  const targetSlug = c.pitchSlug ?? c.id;
                  const active = targetSlug === slug || c.id === campaign.id;
                  return (
                    <Link
                      key={c.id}
                      href={ROUTES.pitch(targetSlug)}
                      className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] transition-colors ${
                        active
                          ? "border border-[#C6A87D]/50 text-[#C6A87D]"
                          : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                      }`}
                    >
                      {c.brandName.split(" ")[0]}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playSoftClickTone();
              }}
              aria-label="Toggle UI sound"
              className="hidden items-center gap-1.5 rounded-[2px] border border-[#F4EFE6]/15 px-2.5 py-1.5 font-mono text-[10px] text-[#9BA3B4] hover:text-[#F4EFE6] sm:inline-flex"
            >
              {soundEnabled ? <Volume2 className="size-3 text-[#C6A87D]" /> : <VolumeX className="size-3" />}
              <span>SOUND</span>
            </button>

            <div className="flex w-full items-center gap-1 rounded-[2px] border border-[#F4EFE6]/15 bg-[#0D1322] p-1 sm:w-auto sm:gap-1.5">
              <button
                type="button"
                onClick={() => setTab("proposal")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1.5 font-mono text-[11px] transition-colors sm:flex-initial sm:px-3 sm:text-xs ${
                  tab === "proposal"
                    ? "bg-[#F4EFE6] font-medium text-[#070B14]"
                    : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                }`}
              >
                <Layers className="size-3.5 shrink-0" />
                <span>
                  01 · Propunere<span className="hidden sm:inline"> &amp; Buget</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab("deliverables")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1.5 font-mono text-[11px] transition-colors sm:flex-initial sm:px-3 sm:text-xs ${
                  tab === "deliverables"
                    ? "bg-[#F4EFE6] font-medium text-[#070B14]"
                    : "text-[#9BA3B4] hover:text-[#F4EFE6]"
                }`}
              >
                <Film className="size-3.5 shrink-0" />
                <span>
                  02 · Clipuri<span className="hidden sm:inline"> Verificate</span>
                </span>
                {visibleDeliverablesCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    <CheckCircle2 className="size-2.5" />
                    {visibleDeliverablesCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {tab === "proposal" ? (
        <>
          <PitchHero
            campaign={campaign}
            agency={agency}
            simulation={simulation}
            soundEnabled={soundEnabled}
            onJumpToBudget={() => {
              document.getElementById("budget-simulator")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <BudgetSimulator
            budget={budget}
            onBudgetChange={(next) => setBudget(next)}
            simulation={simulation}
            accentColor={accentColor}
          />
          <CreatorRoster
            creators={campaign.creators}
            selectedIds={simulation.selectedCreatorIds}
            accentColor={accentColor}
          />
          <BrandSafetyProof
            brandName={campaign.brandName}
            creators={campaign.creators}
            selectedIds={simulation.selectedCreatorIds}
            brief={campaign.brief}
            accentColor={accentColor}
          />
          <ConceptsStudio
            campaignId={campaign.id}
            creators={campaign.creators}
            accentColor={accentColor}
          />
          <PitchQrFooter
            campaign={campaign}
            budget={budget}
            currentStatus={effectiveStatus}
            onApproved={(next) => setStatusOverride(next)}
          />
        </>
      ) : (
        <DeliveryRoom
          key={`${campaign.id}-${campaign.deliverables.length}`}
          deliverables={campaign.deliverables}
          creators={campaign.creators}
          campaignSlug={campaign.pitchSlug}
          brandName={campaign.brandName}
          accentColor={accentColor}
        />
      )}
    </div>
  );
}
