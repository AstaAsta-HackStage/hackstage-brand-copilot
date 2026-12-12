"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Globe, QrCode } from "lucide-react";
import type { CampaignDetail } from "@/types/schema";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import {
  formatCampaignStatusRo,
  getAllFallbackCampaigns,
  readAgencyCookieClient,
  resolveAgencyClient,
  resolveCampaignClient,
} from "@/components/pitch/pitch-fallback-data";
import { useCampaignRealtimeSafe } from "@/components/pitch/use-campaign-realtime-safe";
import { DeliveryRoom } from "./delivery-room";

export function BrandPortalClient({
  initialAgencySlug,
}: {
  initialAgencySlug?: string;
} = {}) {
  const params = useSearchParams();
  const campaignParam = params.get(QUERY_KEYS.campaign);
  const agencyParam = params.get(QUERY_KEYS.agency);

  const [campaigns, setCampaigns] = useState<CampaignDetail[]>(() => getAllFallbackCampaigns());
  const [selectedId, setSelectedId] = useState<string | null>(campaignParam);

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch("/api/campaigns");
      if (!res.ok) return;
      const json = (await res.json()) as { campaigns?: CampaignDetail[] };
      if (json.campaigns && json.campaigns.length > 0) {
        setCampaigns(json.campaigns);
      }
    } catch {
      // Fallback fixtures active until P2 /api/campaigns is live
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (active) await loadCampaigns();
    };
    run();
    return () => {
      active = false;
    };
  }, [loadCampaigns]);

  const activeCampaign =
    campaigns.find((c) => c.id === selectedId || c.pitchSlug === selectedId) ??
    resolveCampaignClient(campaignParam);

  useCampaignRealtimeSafe(activeCampaign.id, loadCampaigns);

  const agency = resolveAgencyClient(
    agencyParam ?? initialAgencySlug ?? readAgencyCookieClient() ?? activeCampaign.agencyId,
  );
  const accentColor = agency.primaryColor || "#2563EB";
  const slug = activeCampaign.pitchSlug ?? activeCampaign.id;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#09090B]">
      {/* Executive Brand Summary Bar */}
      <section className="border-b border-[#E4E4E7] bg-[#070B14] py-9 text-[#F4EFE6]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:px-8 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-[#C6A87D]">
              <span>Portal Client · {agency.name}</span>
              <span className="opacity-40">/</span>
              <span className="text-[#86EFAC]">
                {formatCampaignStatusRo(activeCampaign.status)}
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-medium sm:text-4xl">
              {activeCampaign.brandName} — Delivery Room &amp; Pitch
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Aprobi exclusiv clipurile verificate ANPC de agenție sau deschizi microsite-ul interactiv cu QR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Selectează campania"
              value={activeCampaign.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-11 rounded-[2px] border border-[#F4EFE6]/20 bg-[#0D1322] px-3 py-2 font-mono text-xs text-[#F4EFE6]"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.brandName} ({c.budgetEur.toLocaleString("ro-RO")} €)
                </option>
              ))}
            </select>

            <Link
              href="/brand/showcase"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-[#F4EFE6]/20 px-4 py-2.5 font-mono text-xs text-[#F4EFE6] hover:bg-[#F4EFE6]/10"
            >
              <Globe className="size-3.5 text-[#C6A87D]" />
              Vitrină Publică
            </Link>

            <Link
              href={`${ROUTES.pitch(slug)}?budget=${activeCampaign.budgetEur}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#F4EFE6] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#070B14] transition-opacity hover:opacity-90"
            >
              <QrCode className="size-4" />
              Deschide Pitch + QR
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <DeliveryRoom
        key={`${activeCampaign.id}-${activeCampaign.deliverables.length}`}
        deliverables={activeCampaign.deliverables}
        creators={activeCampaign.creators}
        campaignSlug={activeCampaign.pitchSlug}
        brandName={activeCampaign.brandName}
        accentColor={accentColor}
      />
    </div>
  );
}
