import { Suspense } from "react";
import { AgencyShowcase } from "@/components/brand/agency-showcase";
import { PitchFontScope } from "@/components/pitch/pitch-fonts";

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
        <AgencyShowcase />
      </Suspense>
    </PitchFontScope>
  );
}
