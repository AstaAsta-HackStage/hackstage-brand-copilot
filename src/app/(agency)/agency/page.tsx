import { cookies } from "next/headers";
import { Suspense } from "react";
import { BriefIntake } from "@/components/agency/brief-intake";
import { display, eyebrow } from "@/components/agency/labels";
import { RecentCampaigns } from "@/components/agency/recent-campaigns";
import { AGENCY_COOKIE } from "@/lib/routes";
import { MOCK_AGENCIES, getAgency, getCampaignsByAgency } from "@/lib/mock-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A1 · Hero Brief Input (P4). Mock data until GET /api/campaigns (P2) is live. */
export default function AgencyHome({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-14 px-6 py-16">
      <Suspense>
        <AgencyHomeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AgencyHomeContent({ searchParams }: { searchParams: SearchParams }) {
  const { agency: slug } = await searchParams;
  // Precedence (SYNC_LOG 12:50): ?agency > hs_agency cookie > Wave
  const agencySlug = typeof slug === "string" ? slug : (await cookies()).get(AGENCY_COOKIE)?.value;
  const agency = (agencySlug && getAgency(agencySlug)) || MOCK_AGENCIES[0];
  const campaigns = [...getCampaignsByAgency(agency.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <header className="flex flex-col items-center gap-3 text-center">
        <p className={eyebrow}>Brief nou · {agency.name}</p>
        <h1 className={`${display} text-4xl font-semibold`}>De la brief la campanie în 10 secunde.</h1>
        <p className="max-w-md text-[15px] leading-relaxed text-[#52525B]">
          Încarcă brief-ul clientului sau lipește site-ul brandului. Extragem bugetul și regulile, verificăm reputația brandului și alegem
          creatorii care nu își dublează publicul.
        </p>
      </header>
      <BriefIntake agency={agency} />
      <RecentCampaigns campaigns={campaigns} agencySlug={agencySlug} />
    </>
  );
}
