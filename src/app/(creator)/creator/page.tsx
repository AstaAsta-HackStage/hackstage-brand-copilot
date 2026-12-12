import { Loader2 } from "lucide-react";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { CreatorPortal } from "@/components/creator/creator-portal";
import { loadCampaignDetail, loadCampaigns } from "@/components/agency/live-data";
import { AGENCY_COOKIE } from "@/lib/routes";
import { DEMO_CAMPAIGN_ID, DEMO_CREATOR_ID, MOCK_AGENCIES, getAgency } from "@/lib/mock-data";

/** P4 · Creator portal (mobile-first, 390×844): C1 offer · C2 concept studio · C3 upload & audit. */
export default function CreatorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-24">
          <Loader2 className="size-5 animate-spin text-white/55" />
        </div>
      }
    >
      <CreatorContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CreatorContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const requestedCampaign = one(sp.campaign);
  // No ?campaign: open the active agency's campaign (?agency > hs_agency cookie > Wave), so Nova's red shell
  // never shows Wave's VOLTZ. Prefer one the creator can film (approved / sent), else the newest.
  const agencySlug = one(sp.agency) ?? (await cookies()).get(AGENCY_COOKIE)?.value;
  const agency = (agencySlug && getAgency(agencySlug)) || MOCK_AGENCIES[0];
  const own = requestedCampaign ? [] : (await loadCampaigns(agency.id)).campaigns;
  const preferred =
    own.find((c) => c.id === DEMO_CAMPAIGN_ID) ??
    own.find((c) => c.status === "sent_to_creators" || c.status === "approved_by_brand") ??
    own[0];
  const withCreators = (c: Awaited<ReturnType<typeof loadCampaignDetail>>["campaign"]) => (c && c.creators.length > 0 ? c : null);
  const campaign =
    withCreators(requestedCampaign ? (await loadCampaignDetail(requestedCampaign)).campaign : null) ??
    withCreators(preferred ? (await loadCampaignDetail(preferred.id)).campaign : null) ??
    (await loadCampaignDetail(DEMO_CAMPAIGN_ID)).campaign!;
  const requested = one(sp.creator) ?? DEMO_CREATOR_ID;
  const offer = campaign.creators.find((c) => c.creatorId === requested) ?? campaign.creators[0];
  // deliverables come newest first (live and mock alike)
  const previous = campaign.deliverables
    .filter((d) => d.creatorId === offer.creatorId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];

  return <CreatorPortal campaign={campaign} offer={offer} previous={previous} />;
}
