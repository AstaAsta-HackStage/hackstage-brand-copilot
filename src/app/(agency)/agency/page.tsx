import { cookies } from "next/headers";
import { Suspense } from "react";
import { BriefIntake } from "@/components/agency/brief-intake";
import { AudienceBubbles, RollingCounter } from "@/components/agency/lusion-fx";
import { RecentCampaigns } from "@/components/agency/recent-campaigns";
import { AGENCY_COOKIE } from "@/lib/routes";
import { loadCampaigns } from "@/components/agency/live-data";
import { MOCK_AGENCIES, getAgency } from "@/lib/mock-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A1 · Hero Brief Input (P4). Mock data until GET /api/campaigns (P2) is live. */
export default function AgencyHome({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-20 px-5 pt-8 pb-24 md:px-10">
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
  const { campaigns } = await loadCampaigns(agency.id);

  const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
  return (
    <>
      <section className="relative grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] bg-white px-6 pt-10 pb-8 md:px-12 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col gap-8">
          <p className={`${label} text-[#2B2E3A]/60`}>{agency.name} · brief nou</p>
          <h1 className="text-[clamp(44px,6.4vw,96px)] leading-[0.95] font-medium tracking-[-0.045em]">
            Creatori potriviți,
            <br />
            <span className="text-[#2B2E3A]/35">aduși la viață.</span>
          </h1>
          <p className="max-w-[42ch] text-[17px] leading-relaxed text-[#2B2E3A]/75">
            Încarcă brief-ul sau lipește site-ul brandului. Extragem bugetul și regulile, verificăm reputația și alegem creatorii care nu își
            dublează publicul.
          </p>
          <p className={`${label} text-[#2B2E3A]/50`}>brief • risc • match • pitch • qa</p>
        </div>
        <div className="flex justify-center">
          <AudienceBubbles />
        </div>
        <div className="flex items-end justify-between gap-6 border-t border-[#E4E6EF] pt-6 lg:col-span-2">
          <RollingCounter to={campaigns.length} label="campanii active" />
          <span className={`${label} hidden text-[#2B2E3A]/50 sm:inline`}>↓ derulează pentru brief</span>
        </div>
      </section>

      <BriefIntake agency={agency} />
      <RecentCampaigns campaigns={campaigns} agencySlug={agencySlug} />
    </>
  );
}
