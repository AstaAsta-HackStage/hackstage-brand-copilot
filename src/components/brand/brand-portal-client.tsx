"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Globe, QrCode } from "lucide-react";
import type { Campaign, CampaignDetail } from "@/types/schema";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import { useCampaignRealtime } from "@/lib/realtime";
import {
  formatCampaignStatusRo,
  getAgencyLogoSrc,
  getAllFallbackCampaigns,
  readAgencyCookieClient,
  resolveAgencyClient,
  resolveCampaignClient,
} from "@/components/pitch/pitch-fallback-data";
import { DeliveryRoom } from "./delivery-room";

export function BrandPortalClient({
  initialAgencySlug,
}: {
  initialAgencySlug?: string;
} = {}) {
  const params = useSearchParams();
  const campaignParam = params.get(QUERY_KEYS.campaign);
  const agencyParam = params.get(QUERY_KEYS.agency);

  const [campaignList, setCampaignList] = useState<Campaign[]>(() => getAllFallbackCampaigns());
  const [selectedId, setSelectedId] = useState<string | null>(campaignParam);
  const [activeDetail, setActiveDetail] = useState<CampaignDetail>(() =>
    resolveCampaignClient(campaignParam),
  );

  const resolvedAgency = resolveAgencyClient(
    agencyParam ?? initialAgencySlug ?? readAgencyCookieClient(),
  );

  const loadCampaignList = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns?agencyId=${encodeURIComponent(resolvedAgency.id)}`);
      if (!res.ok) return;
      const json = (await res.json()) as { campaigns?: Campaign[] };
      if (json.campaigns && json.campaigns.length > 0) {
        setCampaignList(json.campaigns);
      }
    } catch {
      // Fallback fixtures remain active if offline
    }
  }, [resolvedAgency.id]);

  const targetCampaignId =
    campaignList.find((c) => c.id === selectedId || c.pitchSlug === selectedId)?.id ??
    selectedId ??
    campaignList[0]?.id ??
    activeDetail.id;

  const loadActiveDetail = useCallback(async (idOrSlug: string) => {
    try {
      const res = await fetch(`/api/campaigns/${encodeURIComponent(idOrSlug)}`);
      if (!res.ok) {
        setActiveDetail(resolveCampaignClient(idOrSlug));
        return;
      }
      const json = (await res.json()) as { campaign?: CampaignDetail };
      if (json.campaign) {
        setActiveDetail(json.campaign);
      }
    } catch {
      setActiveDetail(resolveCampaignClient(idOrSlug));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (active) await loadCampaignList();
    };
    run();
    return () => {
      active = false;
    };
  }, [loadCampaignList]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (active && targetCampaignId) await loadActiveDetail(targetCampaignId);
    };
    run();
    return () => {
      active = false;
    };
  }, [targetCampaignId, loadActiveDetail]);

  const { live } = useCampaignRealtime(activeDetail.id, (change) => {
    if (change.type === "campaign" && change.event !== "DELETE") {
      setActiveDetail((prev) => ({ ...prev, ...change.data }));
      void loadCampaignList();
      return;
    }
    if (change.type === "deliverable") {
      void loadActiveDetail(activeDetail.id);
    }
  });

  const agency = resolveAgencyClient(
    agencyParam ?? initialAgencySlug ?? readAgencyCookieClient() ?? activeDetail.agencyId,
  );
  const accentColor = agency.primaryColor || "#2563EB";
  const slug = activeDetail.pitchSlug ?? activeDetail.id;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#09090B]">
      {/* Executive Brand Summary Bar */}
      <section className="border-b border-[#E4E4E7] bg-[#070B14] py-9 text-[#F4EFE6]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:px-8 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-[#C6A87D]">
              <span className="inline-flex items-center rounded-[2px] bg-[#F4EFE6] px-2 py-0.5">
                <img
                  src={getAgencyLogoSrc(agency.slug)}
                  alt={agency.name}
                  className="h-4 w-auto object-contain"
                />
              </span>
              <span>Portal Client</span>
              <span className="opacity-40">/</span>
              <span className="text-[#86EFAC]">
                {formatCampaignStatusRo(activeDetail.status)}
              </span>
              {live && (
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-[#86EFAC]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#16A34A]" />
                  Live
                </span>
              )}
            </div>
            <h1 className="mt-2 font-serif text-3xl font-medium sm:text-4xl">
              {activeDetail.brandName} — Delivery Room &amp; Pitch
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Aprobi exclusiv clipurile verificate ANPC de agenție sau deschizi microsite-ul interactiv cu QR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Selectează campania"
              value={activeDetail.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-11 rounded-[2px] border border-[#F4EFE6]/20 bg-[#0D1322] px-3 py-2 font-mono text-xs text-[#F4EFE6]"
            >
              {campaignList.map((c) => (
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
              href={`${ROUTES.pitch(slug)}?budget=${activeDetail.budgetEur}`}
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
        key={`${activeDetail.id}-${activeDetail.deliverables.length}-${activeDetail.deliverables.map((d) => d.status).join(",")}`}
        deliverables={activeDetail.deliverables}
        creators={activeDetail.creators}
        campaignSlug={activeDetail.pitchSlug}
        brandName={activeDetail.brandName}
        accentColor={accentColor}
      />
    </div>
  );
}
