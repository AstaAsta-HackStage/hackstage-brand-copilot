import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn, formatEur } from "@/lib/utils";
import type { Campaign } from "@/types/schema";
import { STATUS_LABEL, STATUS_TONE, display, eyebrow, withAgency } from "./labels";

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(
    new Date(iso),
  );

export function RecentCampaigns({ campaigns, agencySlug }: { campaigns: Campaign[]; agencySlug?: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className={eyebrow}>Campanii recente</h2>
      {campaigns.length === 0 ? (
        <p className="py-4 text-sm text-[#71717A]">Nicio campanie încă. Începe cu un brief.</p>
      ) : (
        <ul className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
          {campaigns.slice(0, 4).map((c) => (
            <li key={c.id}>
              <Link
                href={withAgency(`/agency/campaigns/${c.id}`, agencySlug)}
                className="group flex items-center gap-4 py-3.5 transition-colors hover:bg-white/60"
              >
                <span className={cn(display, "flex-1 text-[15px] font-medium")}>{c.brandName}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_TONE[c.status])}>{STATUS_LABEL[c.status]}</span>
                <span className="w-24 text-right font-mono text-sm tabular-nums">{formatEur(c.budgetEur)}</span>
                <span className="w-28 text-right text-xs text-[#71717A]">{fmtDate(c.createdAt)}</span>
                <ChevronRight className="size-4 text-[#9BA3B4] transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
