"use client";
import { parseAsString, parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/agency/lusion-fx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useCampaignRealtime } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import type { CampaignCreator, CampaignDetail, DeliverableItem } from "@/types/schema";
import { ConceptStudio } from "./concept-studio";
import { CreatorHero } from "./creator-hero";
import { OfferCard, canFilm } from "./offer-card";
import { UploadAudit } from "./upload-audit";

const TABS = ["offer", "ideas", "upload"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], string> = { offer: "Ofertă", ideas: "Idei", upload: "Încarcă" };

/** `canSwitch`: the demo creator switcher (admins previewing); a signed-in creator only ever sees themself. */
export function CreatorPortal({
  campaign,
  offer: initialOffer,
  canSwitch = true,
}: {
  campaign: CampaignDetail;
  offer: CampaignCreator;
  previous?: DeliverableItem;
  canSwitch?: boolean;
}) {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("offer"));
  // Switching creator stays on the client (shallow URL update, no server round trip): the page doesn't reload,
  // the hero swaps its text in place and the content fades over.
  const [sel, setSel] = useQueryStates({ campaign: parseAsString, creator: parseAsString });
  const offer = (canSwitch && campaign.creators.find((c) => c.creatorId === sel.creator)) || initialOffer;
  const previous = campaign.deliverables
    .filter((d) => d.creatorId === offer.creatorId)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];
  const creator = offer.creator;
  const ideaCount = Math.min(offer.concepts.length, 3); // the studio shows at most 3
  // The hero pill follows this creator's latest clip, not only the campaign (QA: Radu's clip was refused
  // but the hero still said "Poți filma").
  const clipStatus = previous?.status;
  const pill: { text: string; tone: "ok" | "warn" | "bad" } = !canFilm(campaign)
    ? { text: "Așteptăm aprobarea brandului", tone: "warn" }
    : clipStatus === "agency_rejected" || clipStatus === "revision_requested"
      ? { text: "Clip trimis înapoi · Refă-l", tone: "bad" }
      : clipStatus === "brand_approved"
        ? { text: "Aprobat de brand · Poți posta", tone: "ok" }
        : clipStatus
          ? { text: "Clip trimis · În verificare", tone: "warn" }
          : { text: "Aprobat de brand · Poți filma", tone: "ok" };
  useLiveRefresh(campaign.id, offer.creatorId);
  const next =
    tab === "offer" && canFilm(campaign)
      ? { to: "ideas" as const, label: ideaCount === 1 ? "Vezi ideea" : `Vezi cele ${ideaCount} idei` }
      : tab === "ideas" && canFilm(campaign)
        ? { to: "upload" as const, label: "Am filmat · Încarcă clipul" }
        : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-4 px-4 pt-4 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-x-12 lg:px-8 lg:pt-12 lg:pb-16",
        next ? "pb-28" : "pb-6",
      )}
    >
      <div className="lg:col-span-2 lg:mb-4">
        <CreatorHero
          firstName={creator?.fullName.split(" ")[0] ?? ""}
          handle={creator?.handle ?? ""}
          followers={creator?.followers ?? 0}
          brandName={campaign.brandName}
          feeEur={offer.allocatedFeeEur}
          pill={pill}
          concepts={offer.concepts}
          accepted={offer.offerStatus === "accepted"}
        />
      </div>
      {/* Desktop: left rail (switch creator · tabs), content on the right. Mobile: one column. */}
      <aside className="contents lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-6">

      {canSwitch && campaign.creators.length > 1 && (
        <p className="-mb-2 font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/45 uppercase lg:mb-0">
          Demo · alt creator
        </p>
      )}
      {canSwitch && campaign.creators.length > 1 && (
        <nav aria-label="Schimbă creatorul (demo)" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {campaign.creators.map((c) => (
            <Link
              key={c.creatorId}
              href={`?campaign=${campaign.id}&creator=${c.creatorId}${tab !== "offer" ? `&tab=${tab}` : ""}`}
              scroll={false}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                void setSel({ campaign: campaign.id, creator: c.creatorId });
              }}
              aria-current={c.creatorId === offer.creatorId ? "true" : undefined}
              ref={c.creatorId === offer.creatorId ? (el) => el?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
              className={cn(
                "flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-xs lg:text-sm",
                c.creatorId === offer.creatorId
                  ? "border-brand bg-brand/25 text-white"
                  : "border-white/[0.08] bg-[#0B0C10] text-white/70 transition-colors duration-300 hover:bg-white hover:text-black",
              )}
            >
              {c.creator?.handle}
            </Link>
          ))}
        </nav>
      )}

      <div role="tablist" className="sticky top-14 z-30 -mx-4 grid grid-cols-3 gap-1 border-b border-white/[0.08] bg-black/95 px-4 py-2 backdrop-blur lg:static lg:mx-0 lg:grid-cols-1 lg:rounded-[20px] lg:border lg:bg-[#0B0C10] lg:p-1.5">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => void setTab(t === "offer" ? null : t)}
            className={cn(
              "min-h-[44px] rounded-full text-sm font-medium transition-colors lg:px-4 lg:text-left",
              tab === t ? "bg-white/95 text-black" : "text-white/55 hover:text-white",
            )}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      </aside>

      <section className="flex min-w-0 flex-col gap-4 lg:gap-6">
      <Reveal key={`${tab}-${offer.creatorId}`}>
        {tab === "offer" && <OfferCard campaign={campaign} offer={offer} />}
        {tab === "ideas" && <ConceptStudio key={offer.creatorId} concepts={offer.concepts.slice(0, 3)} campaignId={campaign.id} />}
        {tab === "upload" && <UploadAudit key={offer.creatorId} campaignId={campaign.id} creatorId={offer.creatorId} brief={campaign.brief} previous={previous} />}
      </Reveal>
      {next && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-black/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <button
            type="button"
            onClick={() => {
              void setTab(next.to);
              window.scrollTo({ top: 0 });
            }}
            className="group mx-auto flex h-12 w-full max-w-[408px] items-center lg:mx-0 lg:w-auto lg:px-7 justify-center gap-2 rounded-full bg-brand text-[15px] font-medium text-brand-foreground"
          >
            {next.label} <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      )}
      </section>
    </div>
  );
}

/**
 * Live status for the creator: when the brand approves the campaign or the agency / brand decides on this
 * creator's clip, re-read the page's server data (debounced, one refresh per burst of changes).
 */
function useLiveRefresh(campaignId: string, creatorId: string) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useCampaignRealtime(campaignId, (change) => {
    if (change.type === "deliverable" && change.event !== "DELETE" && change.data.creatorId !== creatorId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 400);
  });
}
