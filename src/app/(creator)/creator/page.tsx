import { Loader2 } from "lucide-react";
import { Suspense } from "react";
import { CreatorPortal } from "@/components/creator/creator-portal";
import { DEMO_CAMPAIGN_ID, DEMO_CREATOR_ID, getCampaign, getDeliverablesForCreator } from "@/lib/mock-data";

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
  const campaign = getCampaign(one(sp.campaign) ?? "") ?? getCampaign(DEMO_CAMPAIGN_ID)!;
  const requested = one(sp.creator) ?? DEMO_CREATOR_ID;
  const offer = campaign.creators.find((c) => c.creatorId === requested) ?? campaign.creators[0];
  const previous = getDeliverablesForCreator(offer.creatorId, campaign.id).at(-1);

  return <CreatorPortal campaign={campaign} offer={offer} previous={previous} />;
}
