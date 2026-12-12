import { Loader2 } from "lucide-react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CampaignWorkspace } from "@/components/agency/campaign-workspace";
import { loadCampaignDetail } from "@/components/agency/live-data";
import { MOCK_AGENCIES, getAgency } from "@/lib/mock-data";
import { AGENCY_COOKIE } from "@/lib/routes";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** A2 · Deal & Overlap Workspace (P4). Mock data until GET /api/campaigns/[id] (P2) is live. */
export default function CampaignPage(props: Props) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-brand" />
        </div>
      }
    >
      <CampaignContent {...props} />
    </Suspense>
  );
}

async function CampaignContent({ params, searchParams }: Props) {
  const [{ id }, { agency }] = await Promise.all([params, searchParams]);
  // Tenant isolation: a campaign only opens under its own agency (?agency > hs_agency cookie > Wave, as on /agency)
  const slug = typeof agency === "string" ? agency : (await cookies()).get(AGENCY_COOKIE)?.value;
  const active = (slug && getAgency(slug)) || MOCK_AGENCIES[0];
  const { campaign } = await loadCampaignDetail(id);
  if (!campaign || campaign.agencyId !== active.id) notFound();
  return <CampaignWorkspace campaign={campaign} agencySlug={typeof agency === "string" ? agency : undefined} />;
}
