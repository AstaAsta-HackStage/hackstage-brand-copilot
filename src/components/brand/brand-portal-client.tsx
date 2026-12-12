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
  getAllFallbackCampaigns,
  readAgencyCookieClient,
  resolveAgencyClient,
  resolveCampaignClient,
} from "@/components/pitch/pitch-fallback-data";
import { AgencyWordmark } from "@/components/pitch/agency-wordmark";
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
    <div className="min-h-screen bg-black text-white">
      {/* Studio Noir Brand Portal Header */}
      <section className="border-b border-white/[0.08] bg-black py-12">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:px-8 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.04em] text-white/55">
              <AgencyWordmark slug={agency.slug} name={agency.name} className="h-6 w-auto" />
              <span>•</span>
              <span>Portal Client</span>
              <span>•</span>
              <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-0.5 text-[10px] text-[#4ADE80]">
                {formatCampaignStatusRo(activeDetail.status)}
              </span>
              {live && (
                <span className="inline-flex items-center gap-1.5 text-[10px] text-[#4ADE80]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                  Live
                </span>
              )}
            </div>
            <h1 className="mt-3 text-[clamp(32px,4.2vw,56px)] font-medium leading-[0.95] tracking-[-0.04em]">
              {activeDetail.brandName}{" "}
              <span className="text-white/35">Delivery Room</span>
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/65">
              Aprobi exclusiv clipurile verificate ANPC de agenție sau deschizi microsite-ul interactiv cu QR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Selectează campania"
              value={activeDetail.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-[44px] rounded-full border border-white/15 bg-[#15161C] px-4 py-2 font-mono text-xs text-white outline-none focus:border-white/40"
            >
              {campaignList.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0B0C10] text-white">
                  {c.brandName} ({c.budgetEur.toLocaleString("ro-RO")} €)
                </option>
              ))}
            </select>

            <Link
              href="/brand/showcase"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
            >
              <Globe className="size-3.5" style={{ color: accentColor }} />
              Vitrină Publică
            </Link>

            <Link
              href={`${ROUTES.pitch(slug)}?budget=${activeDetail.budgetEur}`}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
            >
              <QrCode className="size-4" />
              <span>Deschide Pitch + QR</span>
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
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
