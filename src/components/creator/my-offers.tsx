"use client";
/**
 * P4 · "Ofertele mele": the signed-in creator's offers, from P2's GET /api/offers, answered with PATCH /api/offers.
 *   campaign draft / sent_to_brand        → "Așteaptă aprobarea brandului", no buttons
 *   offer pending / sent (brand approved) → Accept / Refuz
 *   accepted                              → "Acceptat", opens the campaign (ideas, upload, AI check)
 *   declined                              → "Refuzat"
 * Errors show P2's ApiError.error (with a retry). The list reloads when the tab comes back into view and every
 * minute while it is visible; an offer the creator hasn't seen yet is marked "Nou" (seen ids in localStorage),
 * and one that arrives while the page is open also gets a note at the top.
 */
import { ArrowUpRight, Check, Loader2, RotateCw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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

const SEEN_KEY = "hs:seen-offers";
const POLL_MS = 60_000;
const readSeen = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
};
const offerKey = (o: OfferItem) => `${o.offer.creatorId}:${o.campaign.id}`;

export function MyOffers({ openCampaignId, previewCampaignId }: { openCampaignId?: string; previewCampaignId?: string }) {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set()); // unseen open offers, marked "Nou"
  const [arrived, setArrived] = useState<string | null>(null); // brand of an offer that came in while open
  const known = useRef<Set<string> | null>(null); // keys of the previous load (null before the first)

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/offers", { cache: "no-store" });
      if (!res.ok) throw new Error(await errorOf(res, "Nu am putut încărca ofertele."));
      const body = (await res.json()) as { offers: OfferItem[] };
      const open = body.offers.filter((o) => viewOf(o).canAnswer);
      const seen = readSeen();
      setFresh((prev) => new Set([...prev, ...open.filter((o) => !seen.has(offerKey(o))).map(offerKey)]));
      if (known.current) {
        const added = open.find((o) => !known.current!.has(offerKey(o)));
        if (added) setArrived(added.campaign.brandName);
      }
      known.current = new Set(body.offers.map(offerKey));
      localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, ...open.map(offerKey)])]));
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
    const poll = window.setInterval(() => document.visibilityState === "visible" && void load(), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const retry = async () => {
    setRetrying(true);
    await load();
    setRetrying(false);
  };
  // the page's one h1: the studio hero's when a campaign is open below, else this list's
  const Heading = openCampaignId ? "h2" : "h1";
  const freshCount = offers?.filter((o) => fresh.has(offerKey(o)) && viewOf(o).canAnswer).length ?? 0;

  const answered = (campaignId: string, offer: CampaignCreator) =>
    setOffers((list) => list?.map((o) => (o.campaign.id === campaignId ? { ...o, offer } : o)) ?? null);

  return (
    <section aria-labelledby="my-offers" className="flex flex-col gap-4 px-4 pt-6 lg:px-8 lg:pt-12">
      <div className="flex items-baseline justify-between gap-4">
        <Heading id="my-offers" className={cn(display, "text-[clamp(30px,3.6vw,48px)] leading-[0.95] font-medium tracking-[-0.04em]")}>
          Ofertele mele
        </Heading>
        {offers && (
          <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/50 uppercase tabular-nums">
            {freshCount > 0 && <span className="mr-2 text-brand">{freshCount === 1 ? "1 nouă" : `${freshCount} noi`}</span>}(
            {String(offers.length).padStart(2, "0")})
          </span>
        )}
      </div>

      <div role="status" aria-live="polite">
        {arrived && (
          <p className="flex items-center justify-between gap-3 rounded-2xl border border-brand/40 bg-brand/15 px-5 py-3 text-[14px] text-white">
            <span>Ai o ofertă nouă de la {arrived}.</span>
            <button type="button" onClick={() => setArrived(null)} aria-label="Închide anunțul" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white/70 hover:text-white">
              <X className="size-4" />
            </button>
          </p>
        )}
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#DC2626]/15 px-5 py-3 text-[14px] text-[#F87171]">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void retry()}
            disabled={retrying}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-4 text-[13px] text-white hover:bg-white hover:text-black disabled:opacity-60"
          >
            <RotateCw className={cn("size-4", retrying && "animate-spin")} /> Încearcă din nou
          </button>
        </div>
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
              open={item.campaign.id === openCampaignId || item.campaign.id === previewCampaignId}
              previewed={item.campaign.id === previewCampaignId}
              isNew={fresh.has(offerKey(item)) && viewOf(item).canAnswer}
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

function OfferRow({
  item,
  open,
  isNew,
  previewed,
  onAnswered,
}: {
  item: OfferItem;
  open: boolean;
  isNew: boolean;
  previewed: boolean;
  onAnswered: (offer: CampaignCreator, d: Decision) => void;
}) {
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
          <span className={cn(display, "flex items-center gap-2 truncate text-lg font-semibold")}>
            {isNew && <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="Nouă" />}
            {campaign.brandName}
          </span>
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
        {view.canAnswer && !previewed && (
          <Link href={`/creator?campaign=${campaign.id}`} scroll={false} className="inline-flex min-h-11 items-center text-sm text-white/70 underline-offset-4 hover:text-white hover:underline">
            Vezi detaliile
          </Link>
        )}
        {view.canAnswer && previewed && <span className="text-sm text-white/60">Detaliile, mai jos</span>}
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
