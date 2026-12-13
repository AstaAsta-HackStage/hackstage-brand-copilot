import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { MOCK_AGENCIES } from "@/lib/mock-data";
import { AGENCY_COOKIE } from "@/lib/routes";
import { BrandPortalClient } from "@/components/brand/brand-portal-client";

async function BrandRouteLoader() {
  await connection();
  const [jar, user] = await Promise.all([cookies(), getSessionUser()]);
  const cookieAgency = jar.get(AGENCY_COOKIE)?.value;
  const sessionAgency =
    user && user.role !== "super_admin" && user.agencyId
      ? MOCK_AGENCIES.find((a) => a.id === user.agencyId)?.slug
      : undefined;

  return (
    <BrandPortalClient
      initialAgencySlug={sessionAgency ?? cookieAgency}
      brandCampaignIds={user?.role === "brand" ? user.campaignIds : undefined}
    />
  );
}

export default function BrandPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#C6A87D]">
          Se încarcă Brand Delivery Room...
        </div>
      }
    >
      <BrandRouteLoader />
    </Suspense>
  );
}
