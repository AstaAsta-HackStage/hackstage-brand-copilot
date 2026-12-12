"use client";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import Link from "next/link";
import { display, initials } from "@/components/agency/labels";
import { cn, formatCompact } from "@/lib/utils";
import type { CampaignCreator, CampaignDetail, DeliverableItem } from "@/types/schema";
import { ConceptStudio } from "./concept-studio";
import { OfferCard } from "./offer-card";
import { UploadAudit } from "./upload-audit";

const TABS = ["offer", "ideas", "upload"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], string> = { offer: "Ofertă", ideas: "Idei", upload: "Upload" };

export function CreatorPortal({ campaign, offer, previous }: { campaign: CampaignDetail; offer: CampaignCreator; previous?: DeliverableItem }) {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("offer"));
  const creator = offer.creator;

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      <header className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground">
          {initials(creator?.handle ?? "")}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className={cn(display, "truncate text-lg font-semibold")}>Salut, {creator?.fullName.split(" ")[0]}</span>
          <span className="truncate text-xs text-[#71717A]">
            {creator?.handle} · {formatCompact(creator?.followers ?? 0)} urmăritori
          </span>
        </div>
      </header>

      {campaign.creators.length > 1 && (
        <nav aria-label="Schimbă creatorul (demo)" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {campaign.creators.map((c) => (
            <Link
              key={c.creatorId}
              href={`?campaign=${campaign.id}&creator=${c.creatorId}${tab !== "offer" ? `&tab=${tab}` : ""}`}
              scroll={false}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs",
                c.creatorId === offer.creatorId ? "border-brand bg-brand/10 text-brand" : "border-[#E4E4E7] bg-white text-[#52525B]",
              )}
            >
              {c.creator?.handle}
            </Link>
          ))}
        </nav>
      )}

      <div role="tablist" className="sticky top-14 z-30 -mx-4 grid grid-cols-3 gap-1 border-b border-[#E4E4E7] bg-[#F8F7F4]/95 px-4 py-2 backdrop-blur">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => void setTab(t === "offer" ? null : t)}
            className={cn(
              "min-h-[44px] rounded-lg text-sm font-medium transition-colors",
              tab === t ? "bg-white text-[#09090B] shadow-[0_1px_2px_rgba(43,38,32,0.08)] ring-1 ring-[#E4E4E7]" : "text-[#71717A]",
            )}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {tab === "offer" && <OfferCard campaign={campaign} offer={offer} />}
      {tab === "ideas" && <ConceptStudio key={offer.creatorId} concepts={offer.concepts.slice(0, 3)} campaignId={campaign.id} />}
      {tab === "upload" && <UploadAudit key={offer.creatorId} campaignId={campaign.id} creatorId={offer.creatorId} brief={campaign.brief} previous={previous} />}
    </div>
  );
}
