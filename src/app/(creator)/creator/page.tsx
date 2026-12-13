import { Loader2 } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { resolveActiveAgency } from "@/components/agency/active-agency";
import { CreatorPortal } from "@/components/creator/creator-portal";
import { MyOffers } from "@/components/creator/my-offers";
import { loadCampaignDetail, loadCampaigns, loadCreatorProfile, loadLatestAcceptedCampaignId } from "@/components/agency/live-data";
import { MyProfile } from "@/components/creator/my-profile";
import { OfferCard } from "@/components/creator/offer-card";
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
const ANSWERABLE = new Set<CampaignDetail["status"]>(["approved_by_brand", "sent_to_creators"]);

async function CreatorContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { agency, user } = await resolveActiveAgency(one(sp.agency));
  if (!user) redirect("/login?next=/creator");
  const requestedCampaign = one(sp.campaign);

  /* A creator sees only their own offers; ?creator= is ignored. The studio opens once an offer is accepted. */
  if (user.role === "creator") {
    if (!user.creatorId) return <MyOffers />;
    // No ?campaign: open the newest accepted offer straight away (the list stays on top for the others)
    const [campaignId, profile] = await Promise.all([
      requestedCampaign ?? loadLatestAcceptedCampaignId(user.creatorId),
      loadCreatorProfile(user.creatorId),
    ]);
    const detail = campaignId ? (await loadCampaignDetail(campaignId)).campaign : null;
    const offer = detail?.creators.find((c) => c.creatorId === user.creatorId);
    const open = detail && offer?.offerStatus === "accepted" ? { campaign: detail, offer } : null;
    // An offer still to answer: show the brief (rules, deadline) before Accept; ideas and upload open after it
    const preview =
      detail && offer && !open && ANSWERABLE.has(detail.status) && (offer.offerStatus === "sent" || offer.offerStatus === "pending") && offer.brandStatus !== "rejected"
        ? { campaign: detail, offer }
        : null;
    return (
      <>
        <MyOffers openCampaignId={open?.campaign.id} previewCampaignId={preview?.campaign.id} />
        {open && <CreatorPortal campaign={open.campaign} offer={open.offer} canSwitch={false} />}
        {preview && (
          <section aria-label={`Detaliile ofertei ${preview.campaign.brandName}`} className="flex flex-col gap-4 px-4 pt-6 lg:px-8 lg:pt-10">
            <p className="text-sm text-white/60">Acceptă oferta de mai sus ca să deschizi ideile și încărcarea clipului.</p>
            <OfferCard campaign={preview.campaign} offer={preview.offer} />
          </section>
        )}
        {profile && <MyProfile creator={profile} />}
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
