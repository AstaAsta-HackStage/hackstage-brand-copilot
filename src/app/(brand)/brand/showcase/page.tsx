import { Suspense } from "react";
import { cookies } from "next/headers";
import { AGENCY_COOKIE } from "@/lib/routes";
import { AgencyShowcase } from "@/components/brand/agency-showcase";
import { PitchFontScope } from "@/components/pitch/pitch-fonts";

async function ShowcaseRouteLoader() {
  const cookieAgency = (await cookies()).get(AGENCY_COOKIE)?.value;
  return <AgencyShowcase initialAgencySlug={cookieAgency} />;
}

export default function ShowcasePage() {
  return (
    <PitchFontScope>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#C6A87D]">
            Se încarcă vitrina agenției...
          </div>
        }
      >
        <ShowcaseRouteLoader />
      </Suspense>
    </PitchFontScope>
  );
}
