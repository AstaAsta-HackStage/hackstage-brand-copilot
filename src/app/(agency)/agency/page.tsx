import { Suspense } from "react";
import { BriefIntake } from "@/components/agency/brief-intake";
import { HeroSpheres } from "@/components/agency/hero-spheres";
import { IntroLoader, LineReveal, Reveal, RollingCounter } from "@/components/agency/lusion-fx";
import { RecentCampaigns } from "@/components/agency/recent-campaigns";
import { loadCampaigns } from "@/components/agency/live-data";
import { resolveActiveAgency } from "@/components/agency/active-agency";
import { DEMO_CAMPAIGN_ID } from "@/lib/mock-data";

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
  // agency_admin: the session's agency; super_admin / no session: ?agency > hs_agency cookie > Wave
  const { agency } = await resolveActiveAgency(typeof slug === "string" ? slug : undefined);
  const { campaigns } = await loadCampaigns(agency.id);
  // Hero spheres show this agency's own numbers: the newest campaign that has a match (sent ones first)
  const matched = campaigns.filter((c) => c.matchSummary);
  // the demo campaign first (the pitch tells its "42% → 8%" story), else the newest one sent past draft
  const ref = (matched.find((c) => c.id === DEMO_CAMPAIGN_ID) ?? matched.find((c) => c.status !== "draft") ?? matched[0])?.matchSummary;

  const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
  return (
    <>
      <IntroLoader />
      <section className="relative grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0B0C10] px-6 pt-10 pb-8 md:px-12 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col gap-8">
          <p className={`${label} text-white/60`}>{agency.name} · brief nou</p>
          <h1 className="text-[clamp(44px,6.4vw,96px)] leading-[0.95] font-medium tracking-[-0.045em]">
            <LineReveal lines={["Creatori", "potriviți,", <span key="l3" className="text-white/35">aduși la viață.</span>]} />
          </h1>
          <p className="max-w-[42ch] text-[17px] leading-relaxed text-white/75">
            Încarcă brief-ul sau lipește site-ul brandului. Extragem bugetul și regulile, verificăm reputația și alegem creatorii care nu își
            dublează publicul.
          </p>
          <p className={`${label} text-white/50`}>brief • risc • match • pitch • qa</p>
        </div>
        <div className="flex justify-center">
          <HeroSpheres
            naiveOverlap={ref ? Math.round(ref.naiveMix.avgOverlapPct * 100) : undefined}
            optimisedOverlap={ref ? Math.round(ref.optimizedMix.avgOverlapPct * 100) : undefined}
          />
        </div>
        <div className="flex items-end justify-between gap-6 border-t border-white/10 pt-6 lg:col-span-2">
          <RollingCounter to={campaigns.filter((c) => c.status !== "draft").length} label="campanii active" />
          <span className={`${label} hidden text-white/50 sm:inline`}>↓ derulează pentru brief</span>
        </div>
      </section>

      <Reveal>
        <BriefIntake agency={agency} />
      </Reveal>
      <Reveal>
        <RecentCampaigns campaigns={campaigns} agencySlug={agency.slug} />
      </Reveal>
    </>
  );
}
