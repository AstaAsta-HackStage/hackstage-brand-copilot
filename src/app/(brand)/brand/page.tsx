import { Suspense } from "react";
import { BrandPortalClient } from "@/components/brand/brand-portal-client";

export default function BrandPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#C6A87D]">
          Se încarcă Brand Delivery Room...
        </div>
      }
    >
      <BrandPortalClient />
    </Suspense>
  );
}
