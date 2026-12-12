import { Suspense } from "react";
import { cookies } from "next/headers";
import { AGENCY_COOKIE } from "@/lib/routes";
import { BrandPortalClient } from "@/components/brand/brand-portal-client";

async function BrandRouteLoader() {
  const cookieAgency = (await cookies()).get(AGENCY_COOKIE)?.value;
  return <BrandPortalClient initialAgencySlug={cookieAgency} />;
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
