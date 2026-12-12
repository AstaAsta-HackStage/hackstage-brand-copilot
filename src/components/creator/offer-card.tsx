import { Ban, CalendarDays, Check } from "lucide-react";
import { card, display, eyebrow, initials } from "@/components/agency/labels";
import { cn } from "@/lib/utils";
import type { CampaignDetail, CampaignCreator } from "@/types/schema";

export const canFilm = (c: CampaignDetail) => c.status === "approved_by_brand" || c.status === "sent_to_creators" || c.status === "completed";

export const fmtDeadline = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)) : "fără termen";

/** C1 · Offer & rules: brand, deadline, objective, short Do's / Don'ts (fee + status live in the creator hero). */
export function OfferCard({ campaign }: { campaign: CampaignDetail; offer?: CampaignCreator }) {
  const brief = campaign.brief;
  const dos = brief?.mandatoryMessages ?? []; // all of them: the hashtag is usually last (QA: #VOLTZZero was cut)
  const donts = [
    ...(brief?.competitorBrands.length ? [`Fără produse rivale în cadru (${brief.competitorBrands.join(", ")})`] : []),
    ...(brief?.forbiddenTopics ?? []),
  ];

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
      <section className={cn(card, "flex flex-col gap-4 p-4 lg:col-span-2 lg:p-7")}>
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-[20px] bg-white/95 text-sm font-semibold text-black">
            {initials(campaign.brandName.replace(/\s+/g, "."))}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={cn(display, "truncate text-lg font-semibold")}>{campaign.brandName}</span>
            <span className="truncate text-xs text-white/55">{brief?.industry}</span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-white/70">
            <CalendarDays className="size-4" /> {fmtDeadline(brief?.deadline)}
          </span>
        </div>
        {brief?.objective && <p className="text-[15px] leading-relaxed text-white/70 lg:max-w-[70ch]">{brief.objective}</p>}

      </section>

      <section className={cn(card, "flex flex-col gap-3 p-4 lg:p-7")}>
        <h2 className={eyebrow}>Obligatoriu</h2>
        <ul className="flex flex-col gap-2.5">
          {dos.map((d) => (
            <li key={d} className="flex gap-2.5 text-[15px] leading-snug">
              <Check className="mt-0.5 size-4 shrink-0 text-[#4ADE80]" />
              {d}
            </li>
          ))}
          <li className="flex gap-2.5 text-[15px] leading-snug">
            <Check className="mt-0.5 size-4 shrink-0 text-[#4ADE80]" />
            <span>
              Marcaj <b>#ad #parteneriat</b> vizibil din prima secundă (ANPC)
            </span>
          </li>
        </ul>
      </section>

      <section className={cn(card, "flex flex-col gap-3 p-4 lg:p-7")}>
        <h2 className={eyebrow}>Interzis</h2>
        <ul className="flex flex-col gap-2.5">
          {donts.map((d) => (
            <li key={d} className="flex gap-2.5 text-[15px] leading-snug">
              <Ban className="mt-0.5 size-4 shrink-0 text-[#F87171]" />
              {d}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
