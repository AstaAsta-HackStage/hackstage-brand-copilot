import { Loader2 } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { resolveActiveAgency } from "@/components/agency/active-agency";
import { CreatorPortal } from "@/components/creator/creator-portal";
import { MyOffers } from "@/components/creator/my-offers";
import { loadCampaignDetail, loadCampaigns } from "@/components/agency/live-data";
import { canManageAgency } from "@/lib/auth";
import { DEMO_CAMPAIGN_ID, DEMO_CREATOR_ID } from "@/lib/mock-data";
import type { CampaignDetail } from "@/types/schema";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** P4 · Creator portal (mobile-first, 390×844): My offers · C1 offer · C2 concept studio · C3 upload & audit. */
export default function CreatorPage({ searchParams }: { searchParams: SearchParams }) {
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

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function CreatorContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { agency, user } = await resolveActiveAgency(one(sp.agency));
  if (!user) redirect("/login?next=/creator");
  const requestedCampaign = one(sp.campaign);

  /* A creator sees only their own offers; ?creator= is ignored. The studio opens once an offer is accepted. */
  if (user.role === "creator") {
    if (!user.creatorId) return <MyOffers />;
    const detail = requestedCampaign ? (await loadCampaignDetail(requestedCampaign)).campaign : null;
    const offer = detail?.creators.find((c) => c.creatorId === user.creatorId);
    return (
      <>
        <MyOffers openCampaignId={offer?.offerStatus === "accepted" ? detail!.id : undefined} />
        {detail && offer?.offerStatus === "accepted" && <CreatorPortal campaign={detail} offer={offer} canSwitch={false} />}
      </>
    );
  }

  /* agency_admin / super_admin: preview the portal as any creator of a campaign they manage. */
  const manageable = (c: CampaignDetail | null) =>
    c && c.creators.length > 0 && canManageAgency(user, c.agencyId) ? c : null;
  const own = (await loadCampaigns(agency.id)).campaigns;
  const preferred =
    own.find((c) => c.id === DEMO_CAMPAIGN_ID) ??
    own.find((c) => c.status === "sent_to_creators" || c.status === "approved_by_brand") ??
    own[0];
  const campaign =
    manageable(requestedCampaign ? (await loadCampaignDetail(requestedCampaign)).campaign : null) ??
    manageable(preferred ? (await loadCampaignDetail(preferred.id)).campaign : null);
  if (!campaign) {
    return <p className="px-4 py-24 text-center text-sm text-white/60">{agency.name} nu are încă o campanie cu creatori.</p>;
  }
  const requested = one(sp.creator) ?? DEMO_CREATOR_ID;
  const offer = campaign.creators.find((c) => c.creatorId === requested) ?? campaign.creators[0];
  return <CreatorPortal campaign={campaign} offer={offer} />;
}
