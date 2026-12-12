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
        <span className={`${label} text-[#2B2E3A]/50 tabular-nums`}>({String(campaigns.length).padStart(2, "0")})</span>
      </div>
      {campaigns.length === 0 ? (
        <p className="rounded-[28px] bg-white px-7 py-6 text-[#2B2E3A]/60">Nicio campanie încă. Începe cu un brief.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.slice(0, 4).map((c, i) => (
            <li key={c.id}>
              <Link
                href={withAgency(`/agency/campaigns/${c.id}`, agencySlug)}
                className="group flex min-h-[200px] flex-col justify-between gap-6 rounded-[28px] bg-white p-7 transition-colors duration-300 hover:bg-[#0F1016] hover:text-white"
              >
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-50 tabular-nums`}>({String(i + 1).padStart(2, "0")})</span>
                  <span className="rounded-full bg-[#F0F1FA] px-3 py-1 text-[12px] font-medium text-[#2B2E3A] transition-colors group-hover:bg-white/10 group-hover:text-white">
                    {STATUS_LABEL[c.status]}
                  </span>
                </span>
                <span className="text-[clamp(28px,3vw,40px)] leading-none font-medium tracking-[-0.035em]">{c.brandName}</span>
                <span className="flex items-center justify-between">
                  <span className={`${label} opacity-60`}>
                    {formatEur(c.budgetEur)} • {fmtDate(c.createdAt)}
                  </span>
                  <span className="grid size-11 place-items-center rounded-full bg-[#F0F1FA] text-[#0F1016] transition-transform duration-300 group-hover:rotate-45 group-hover:bg-white">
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
