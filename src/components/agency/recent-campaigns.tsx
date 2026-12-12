import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { formatEur } from "@/lib/utils";
import type { Campaign } from "@/types/schema";
import { STATUS_LABEL, withAgency } from "./labels";

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(
    new Date(iso),
  );

export function RecentCampaigns({ campaigns, agencySlug }: { campaigns: Campaign[]; agencySlug?: string }) {
  const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-[clamp(30px,3.6vw,48px)] leading-none font-medium tracking-[-0.035em]">Campanii recente</h2>
        <span className={`${label} text-white/50 tabular-nums`}>({String(campaigns.length).padStart(2, "0")})</span>
      </div>
      {campaigns.length === 0 ? (
        <p className="rounded-[28px] bg-[#0B0C10] px-7 py-6 text-white/60">Nicio campanie încă. Începe cu un brief.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.slice(0, 4).map((c, i) => (
            <li key={c.id}>
              <Link
                href={withAgency(`/agency/campaigns/${c.id}`, agencySlug)}
                className="group flex min-h-[200px] flex-col justify-between gap-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 transition-colors duration-300 hover:bg-white hover:text-black"
              >
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-50 tabular-nums`}>({String(i + 1).padStart(2, "0")})</span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-white/80 transition-colors group-hover:bg-black/5 group-hover:text-black">
                    {STATUS_LABEL[c.status]}
                  </span>
                </span>
                <span className="text-[clamp(28px,3vw,40px)] leading-none font-medium tracking-[-0.035em]">{c.brandName}</span>
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-60`}>
                    {formatEur(c.budgetEur)} • {fmtDate(c.createdAt)}
                  </span>
                  <span className="grid size-11 place-items-center rounded-full bg-white/10 text-white transition-transform duration-300 group-hover:rotate-45 group-hover:bg-black group-hover:text-white">
                    <ArrowUpRight className="size-5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
