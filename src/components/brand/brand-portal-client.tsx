"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, FolderKanban, Globe, QrCode } from "lucide-react";
import type { Campaign, CampaignDetail } from "@/types/schema";
import { QUERY_KEYS, ROUTES } from "@/lib/routes";
import { useCampaignRealtime } from "@/lib/realtime";
import {
  formatCampaignStatusRo,
  getFallbackCampaignsByAgency,
  readAgencyCookieClient,
  resolveAgencyClient,
} from "@/components/pitch/pitch-fallback-data";
import { AgencyWordmark } from "@/components/pitch/agency-wordmark";
import { DeliveryRoom } from "./delivery-room";

async function fetchAgencyCampaigns(agencyId: string): Promise<Campaign[] | null> {
  try {
    const res = await fetch(`/api/campaigns?agencyId=${encodeURIComponent(agencyId)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { campaigns?: Campaign[] };
    return Array.isArray(json.campaigns) ? json.campaigns : null;
  } catch {
    return null;
  }
}

async function fetchAgencyCampaignDetail(
  idOrSlug: string,
  agencyId: string,
): Promise<CampaignDetail | null> {
  try {
    const res = await fetch(`/api/campaigns/${encodeURIComponent(idOrSlug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { campaign?: CampaignDetail };
    if (json.campaign && json.campaign.agencyId === agencyId) {
      return json.campaign;
    }
    return null;
  } catch {
    return null;
  }
}

export function BrandPortalClient({
  initialAgencySlug,
}: {
  initialAgencySlug?: string;
} = {}) {
  const params = useSearchParams();
  const campaignParam = params.get(QUERY_KEYS.campaign);
  const agencyParam = params.get(QUERY_KEYS.agency);

  const agency = resolveAgencyClient(
    agencyParam ?? initialAgencySlug ?? readAgencyCookieClient(),
  );
  const accentColor = agency.primaryColor || "#2563EB";

  const [campaignsByAgency, setCampaignsByAgency] = useState<Record<string, Campaign[]>>({});
  const [detailById, setDetailById] = useState<Record<string, CampaignDetail>>({});
  const [selectedId, setSelectedId] = useState<string | null>(campaignParam);

  const fallbackForAgency = getFallbackCampaignsByAgency(agency.id);
  const campaignList = campaignsByAgency[agency.id] ?? fallbackForAgency;
  const selectedSummary =
    campaignList.find((c) => c.id === selectedId || c.pitchSlug === selectedId) ??
    campaignList[0] ??
    null;
  const targetCampaignId = selectedSummary?.id ?? null;
  const fallbackDetail = targetCampaignId
    ? (fallbackForAgency.find((c) => c.id === targetCampaignId) ?? null)
    : null;
  const activeDetail = targetCampaignId
    ? (detailById[targetCampaignId] ?? fallbackDetail)
    : null;

  useEffect(() => {
    let active = true;
    void fetchAgencyCampaigns(agency.id).then((list) => {
      if (active && list) {
        setCampaignsByAgency((prev) => ({
          ...prev,
          [agency.id]: list,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [agency.id]);

  useEffect(() => {
    if (!targetCampaignId) return;
    let active = true;
    void fetchAgencyCampaignDetail(targetCampaignId, agency.id).then((detail) => {
      if (active && detail) {
        setDetailById((prev) => ({
          ...prev,
          [detail.id]: detail,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [targetCampaignId, agency.id]);

  const { live } = useCampaignRealtime(activeDetail?.id ?? null, (change) => {
    if (!activeDetail) return;
    if (change.type === "campaign" && change.event !== "DELETE") {
      setDetailById((prev) => {
        const current = prev[activeDetail.id] ?? activeDetail;
        return { ...prev, [activeDetail.id]: { ...current, ...change.data } };
      });
      void fetchAgencyCampaigns(agency.id).then((list) => {
        if (list) {
          setCampaignsByAgency((prev) => ({ ...prev, [agency.id]: list }));
        }
      });
      return;
    }
    if (change.type === "deliverable") {
      void fetchAgencyCampaignDetail(activeDetail.id, agency.id).then((detail) => {
        if (detail) {
          setDetailById((prev) => ({ ...prev, [detail.id]: detail }));
        }
      });
    }
  });

  const slug = activeDetail ? (activeDetail.pitchSlug ?? activeDetail.id) : null;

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
              {activeDetail && (
                <>
                  <span>•</span>
                  <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-0.5 text-[10px] text-[#4ADE80]">
                    {formatCampaignStatusRo(activeDetail.status)}
                  </span>
                </>
              )}
              {live && (
                <span className="inline-flex items-center gap-1.5 text-[10px] text-[#4ADE80]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                  Live
                </span>
              )}
            </div>
            <h1 className="mt-3 text-[clamp(32px,4.2vw,56px)] font-medium leading-[0.95] tracking-[-0.04em]">
              {activeDetail ? (
                <>
                  {activeDetail.brandName}{" "}
                  <span className="text-white/35">Delivery Room</span>
                </>
              ) : (
                <>
                  {agency.name}{" "}
                  <span className="text-white/35">Portal Client</span>
                </>
              )}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/65">
              {activeDetail
                ? "Aprobi exclusiv clipurile verificate ANPC de agenție sau deschizi microsite-ul interactiv cu QR."
                : `Nu există încă o campanie activă pentru ${agency.name}. Încarcă un brief în Workspace Agenție sau deschide vitrina publică.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeDetail && campaignList.length > 0 && (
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
            )}

            <Link
              href="/brand/showcase"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
            >
              <Globe className="size-3.5" style={{ color: accentColor }} />
              Vitrină Publică
            </Link>

            {slug && activeDetail ? (
              <Link
                href={`${ROUTES.pitch(slug)}?budget=${activeDetail.budgetEur}`}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
              >
                <QrCode className="size-4" />
                <span>Deschide Pitch + QR</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
              </Link>
            ) : (
              <Link
                href={ROUTES.agency}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
              >
                <FolderKanban className="size-4" />
                <span>Workspace Agenție</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {activeDetail ? (
        <DeliveryRoom
          key={`${activeDetail.id}-${activeDetail.deliverables.length}-${activeDetail.deliverables.map((d) => d.status).join(",")}`}
          deliverables={activeDetail.deliverables}
          creators={activeDetail.creators}
          campaignSlug={activeDetail.pitchSlug}
          brandName={activeDetail.brandName}
          accentColor={accentColor}
        />
      ) : (
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
          <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-10 text-center">
            <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-white/50">
              {agency.name} • Delivery Room gol
            </div>
            <h2 className="mt-3 text-2xl font-medium tracking-[-0.03em] text-white sm:text-3xl">
              Nicio campanie activă pentru {agency.name}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-white/60">
              Când agenția trimite o propunere sau un livrabil aprobat ANPC, clipurile și link-ul Pitch + QR apar aici în timp real.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={ROUTES.agency}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
              >
                <span>Deschide Workspace Agenție</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
              </Link>
              <Link
                href="/brand/showcase"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#15161C] px-5 py-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black"
              >
                <Globe className="size-3.5" style={{ color: accentColor }} />
                Vezi portofoliul {agency.name}
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
