import type { Metadata } from "next";
import { Suspense } from "react";
import { PitchClient } from "@/components/pitch/pitch-client";
import {
  findCampaignClient,
  resolveAgencyClient,
} from "@/components/pitch/pitch-fallback-data";

interface PitchPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string }>;
}

export async function generateMetadata({ params }: PitchPageProps): Promise<Metadata> {
  const { slug } = await params;
  const campaign = findCampaignClient(slug);
  if (!campaign) {
    return {
      title: "Link invalid · HackStage Brand Copilot",
      description: "Această propunere interactivă nu există sau link-ul QR a expirat.",
    };
  }
  const agency = resolveAgencyClient(campaign.agencyId);
  const title = `${campaign.brandName} × ${agency.name}`;
  const description =
    campaign.brief?.objective ??
    `Propunere interactivă de campanie ${agency.name} pentru ${campaign.brandName}.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

async function PitchRouteLoader({ params, searchParams }: PitchPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  return <PitchClient slug={slug} isClientQrView={sp.view === "client"} />;
}

export default function PitchPage(props: PitchPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#C6A87D]">
          Se încarcă propunerea interactivă...
        </div>
      }
    >
      <PitchRouteLoader {...props} />
    </Suspense>
  );
}
