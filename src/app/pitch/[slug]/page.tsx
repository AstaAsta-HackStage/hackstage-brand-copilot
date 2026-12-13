import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { PitchClient } from "@/components/pitch/pitch-client";
import {
  findCampaignClient,
  resolveAgencyClient,
} from "@/components/pitch/pitch-fallback-data";

interface PitchPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string }>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CampaignMetaLookup =
  | { status: "found"; brandName: string; agencyName: string; objective?: string }
  | { status: "not_found" }
  | { status: "error" };

async function lookupCampaignMeta(slug: string): Promise<CampaignMetaLookup> {
  const local = findCampaignClient(slug);
  if (local) {
    const agency = resolveAgencyClient(local.agencyId);
    return {
      status: "found",
      brandName: local.brandName,
      agencyName: agency.name,
      objective: local.brief?.objective,
    };
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { status: "error" };
  }

  try {
    const supabase = createAdminSupabase();
    const byId = UUID_RE.test(slug);
    const { data, error } = await supabase
      .from("campaigns")
      .select("brand_name, agency_id, brief_json")
      .eq(byId ? "id" : "pitch_slug", slug)
      .abortSignal(AbortSignal.timeout(4000))
      .maybeSingle();

    if (error) return { status: "error" };
    if (!data) return { status: "not_found" };

    const row = data as {
      brand_name: string;
      agency_id: string;
      brief_json?: { objective?: string } | null;
    };
    const agency = resolveAgencyClient(row.agency_id);
    return {
      status: "found",
      brandName: row.brand_name,
      agencyName: agency.name,
      objective: row.brief_json?.objective,
    };
  } catch {
    return { status: "error" };
  }
}

export async function generateMetadata({ params }: PitchPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await lookupCampaignMeta(slug);

  if (result.status === "not_found") {
    return {
      title: "Link invalid · HackStage Brand Copilot",
      description: "Această propunere interactivă nu există sau link-ul QR a expirat.",
    };
  }

  if (result.status === "error") {
    return {
      title: "Propunere interactivă · HackStage Brand Copilot",
      description: "Propunere interactivă de campanie.",
    };
  }

  const title = `${result.brandName} × ${result.agencyName}`;
  const description =
    result.objective ??
    `Propunere interactivă de campanie ${result.agencyName} pentru ${result.brandName}.`;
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
  await connection();
  const [{ slug }, sp, user] = await Promise.all([params, searchParams, getSessionUser()]);
  return (
    <PitchClient
      slug={slug}
      isClientQrView={sp.view === "client"}
      sessionUser={
        user
          ? {
              role: user.role,
              campaignIds: user.campaignIds,
            }
          : null
      }
    />
  );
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
