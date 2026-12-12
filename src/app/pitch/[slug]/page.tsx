import { Suspense } from "react";
import { PitchClient } from "@/components/pitch/pitch-client";

interface PitchPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string; agency?: string }>;
}

async function PitchRouteLoader({ params, searchParams }: PitchPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  return (
    <PitchClient
      slug={slug}
      isClientQrView={sp.view === "client"}
      agencySlug={sp.agency}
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
