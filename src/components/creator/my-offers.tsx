"use client";
/**
 * P4 · "Ofertele mele": the signed-in creator's offers, from P2's GET /api/offers, answered with PATCH /api/offers.
 *   campaign draft / sent_to_brand        → "Așteaptă aprobarea brandului", no buttons
 *   offer pending / sent (brand approved) → Accept / Refuz
 *   accepted                              → "Acceptat", opens the campaign (ideas, upload, AI check)
 *   declined                              → "Refuzat"
 * Errors show P2's ApiError.error. The list reloads when the tab comes back into view.
 */
import { ArrowUpRight, Check, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { cn, formatEur } from "@/lib/utils";
import type { ApiError, Campaign, CampaignCreator } from "@/types/schema";
import { card, display, eyebrow } from "@/components/agency/labels";
import { fmtDeadline } from "./offer-card";

type OfferItem = { campaign: Campaign; offer: CampaignCreator };
type Decision = "accepted" | "declined";

const errorOf = async (res: Response, fallback: string) =>
  ((await res.json().catch(() => null)) as ApiError | null)?.error ?? fallback;

const BRAND_PENDING = new Set<Campaign["status"]>(["draft", "sent_to_brand"]);

type View = { text: string; tone: "ok" | "warn" | "bad" | "muted"; canAnswer: boolean };
function viewOf({ campaign, offer }: OfferItem): View {
  if (offer.offerStatus === "accepted") return { text: "Acceptat", tone: "ok", canAnswer: false };
  if (offer.offerStatus === "declined") return { text: "Refuzat", tone: "bad", canAnswer: false };
  if (BRAND_PENDING.has(campaign.status)) return { text: "Așteaptă aprobarea brandului", tone: "warn", canAnswer: false };
  if (campaign.status === "completed") return { text: "Campanie încheiată", tone: "muted", canAnswer: false };
  return { text: "Ofertă nouă", tone: "ok", canAnswer: true };
}

const TONE: Record<View["tone"], string> = {
  ok: "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]",
  warn: "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]",
  bad: "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]",
  muted: "border-white/[0.1] bg-white/[0.04] text-white/60",
};

export function MyOffers({ openCampaignId }: { openCampaignId?: string }) {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/offers", { cache: "no-store" });
      if (!res.ok) throw new Error(await errorOf(res, "Nu am putut încărca ofertele."));
      const body = (await res.json()) as { offers: OfferItem[] };
      setOffers(body.offers);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Nu am putut încărca ofertele.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first load writes state once the fetch resolves
    void load();
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const answered = (campaignId: string, offer: CampaignCreator) =>
    setOffers((list) => list?.map((o) => (o.campaign.id === campaignId ? { ...o, offer } : o)) ?? null);

  return (
    <section aria-labelledby="my-offers" className="flex flex-col gap-4 px-4 pt-6 lg:px-8 lg:pt-12">
      <div className="flex items-baseline justify-between gap-4">
        <h1 id="my-offers" className={cn(display, "text-[clamp(30px,3.6vw,48px)] leading-[0.95] font-medium tracking-[-0.04em]")}>
          Ofertele mele
        </h1>
        {offers && (
          <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/50 uppercase tabular-nums">
            ({String(offers.length).padStart(2, "0")})
          </span>
        )}
      </div>

      {loadError && (
        <p role="alert" className="rounded-2xl bg-[#DC2626]/15 px-5 py-3 text-[14px] text-[#F87171]">
          {loadError}
        </p>
      )}
      {!offers && !loadError && (
        <p className="flex items-center gap-2 py-6 text-sm text-white/60">
          <Loader2 className="size-4 animate-spin" /> Încarc ofertele…
        </p>
      )}
      {offers?.length === 0 && <p className="py-6 text-sm text-white/60">Nu ai încă nicio ofertă. Te anunțăm când agenția îți trimite una.</p>}

      {offers && offers.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {offers.map((item) => (
            <OfferRow
              key={item.campaign.id}
              item={item}
              open={item.campaign.id === openCampaignId}
              onAnswered={(offer, decision) => {
                answered(item.campaign.id, offer);
                if (decision === "accepted") router.push(`/creator?campaign=${item.campaign.id}`, { scroll: false });
                router.refresh();
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function OfferRow({ item, open, onAnswered }: { item: OfferItem; open: boolean; onAnswered: (offer: CampaignCreator, d: Decision) => void }) {
  const { campaign, offer } = item;
  const view = viewOf(item);
  const [busy, setBusy] = useState<Decision | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answer = async (decision: Decision) => {
    setBusy(decision);
    setError(null);
    try {
      const res = await fetch("/api/offers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: campaign.id, decision }),
      });
      if (!res.ok) throw new Error(await errorOf(res, "Nu am putut trimite răspunsul. Încearcă din nou."));
      const body = (await res.json()) as { offer: CampaignCreator };
      onAnswered(body.offer ?? { ...offer, offerStatus: decision }, decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nu am putut trimite răspunsul.");
    } finally {
      setBusy(null);
      setConfirmDecline(false);
    }
  };

  const pill = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-5 text-sm font-medium transition-colors duration-300";
  return (
    <li className={cn(card, "flex flex-col gap-4 p-5 lg:p-6", open && "border-brand")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className={cn(display, "truncate text-lg font-semibold")}>{campaign.brandName}</span>
          <span className={cn(eyebrow, "normal-case")}>{fmtDeadline(campaign.brief?.deadline)}</span>
        </div>
        <span className={cn("shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium", TONE[view.tone])}>{view.text}</span>
      </div>

      <div className="flex items-end justify-between gap-3">
        <span className="flex flex-col">
          <span className="font-[family-name:var(--font-ls-mono)] text-2xl tabular-nums">{formatEur(offer.allocatedFeeEur)}</span>
          <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/50 uppercase">
            {offer.concepts.length === 1 ? "1 idee pregătită" : `${offer.concepts.length} idei pregătite`}
          </span>
        </span>

        {offer.offerStatus === "accepted" && !open && (
          <Link
            href={`/creator?campaign=${campaign.id}`}
            scroll={false}
            className={cn(pill, "group bg-white text-black")}
          >
            Deschide <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
          </Link>
        )}
        {offer.offerStatus === "accepted" && open && <span className="text-sm text-white/60">Deschisă mai jos</span>}
      </div>

      {view.canAnswer && (
        <div className="flex flex-wrap items-center gap-2">
          {!confirmDecline ? (
            <>
              <button type="button" disabled={!!busy} onClick={() => void answer("accepted")} className={cn(pill, "bg-brand text-brand-foreground disabled:opacity-60")}>
                {busy === "accepted" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Accept
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setConfirmDecline(true)}
                className={cn(pill, "bg-[#15161C] text-white/80 hover:bg-white hover:text-black disabled:opacity-60")}
              >
                <X className="size-4" /> Refuz
              </button>
            </>
          ) : (
            <>
              <span className="text-sm text-white/70">Refuzi oferta {campaign.brandName}?</span>
              <button type="button" disabled={!!busy} onClick={() => void answer("declined")} className={cn(pill, "bg-[#DC2626]/20 text-[#F87171] hover:bg-[#DC2626]/30")}>
                {busy === "declined" && <Loader2 className="size-4 animate-spin" />} Da, refuz
              </button>
              <button type="button" disabled={!!busy} onClick={() => setConfirmDecline(false)} className={cn(pill, "text-white/60 hover:text-white")}>
                Înapoi
              </button>
            </>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-[#F87171]">
          {error}
        </p>
      )}
    </li>
  );
}
