import { Loader2 } from "lucide-react";
import { Suspense } from "react";
import { CreatorPortal } from "@/components/creator/creator-portal";
import { loadCampaignDetail } from "@/components/agency/live-data";
import { DEMO_CAMPAIGN_ID, DEMO_CREATOR_ID } from "@/lib/mock-data";

/** P4 · Creator portal (mobile-first, 390×844): C1 offer · C2 concept studio · C3 upload & audit. */
export default function CreatorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-24">
          <Loader2 className="size-5 animate-spin text-[#71717A]" />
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
  const campaign =
    (requestedCampaign ? (await loadCampaignDetail(requestedCampaign)).campaign : null) ??
    (await loadCampaignDetail(DEMO_CAMPAIGN_ID)).campaign!;
  const requested = one(sp.creator) ?? DEMO_CREATOR_ID;
  const offer = campaign.creators.find((c) => c.creatorId === requested) ?? campaign.creators[0];
  // deliverables come newest first (live and mock alike)
  const previous = campaign.deliverables
    .filter((d) => d.creatorId === offer.creatorId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];

  return <CreatorPortal campaign={campaign} offer={offer} previous={previous} />;
}
