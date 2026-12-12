import { Loader2 } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CampaignWorkspace } from "@/components/agency/campaign-workspace";
import { loadCampaignDetail } from "@/components/agency/live-data";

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
  const { campaign } = await loadCampaignDetail(id);
  if (!campaign) notFound();
  return <CampaignWorkspace campaign={campaign} agencySlug={typeof agency === "string" ? agency : undefined} />;
}
