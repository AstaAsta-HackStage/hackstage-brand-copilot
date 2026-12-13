/**
 * P4 · "Profilul meu": the signed-in creator's own card: photo, fee, reach, bio, audiences.
 * Read-only: the agency keeps the roster (there is no profile write route yet).
 */
import { NICHE_LABEL, card, display, eyebrow } from "@/components/agency/labels";
import { getCreatorPortraitSrc } from "@/components/pitch/pitch-fallback-data";
import { cn, formatCompact, formatEur, formatPct } from "@/lib/utils";
import type { CreatorProfile } from "@/types/schema";

const AUDIENCE = (cluster: string) => cluster.replace(/_/g, " ");

export function MyProfile({ creator }: { creator: CreatorProfile }) {
  const stats: { label: string; value: string }[] = [
    { label: "tariful tău / clip", value: formatEur(creator.rateEur) },
    { label: "urmăritori", value: formatCompact(creator.followers) },
    { label: "vizualizări medii", value: formatCompact(creator.avgViews) },
    { label: "engagement", value: formatPct(creator.engagementRate) },
  ];
  return (
    <section aria-labelledby="my-profile" className="px-4 pt-6 pb-10 lg:px-8 lg:pt-10 lg:pb-16">
      <div className={cn(card, "flex flex-col gap-6 p-5 lg:flex-row lg:gap-10 lg:p-8")}>
        <div className="flex items-center gap-4 lg:w-[280px] lg:shrink-0 lg:flex-col lg:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- local portrait, fixed size */}
          <img
            src={getCreatorPortraitSrc(creator.handle, creator.avatarUrl, creator.niche)}
            alt={`Portretul lui ${creator.fullName}`}
            width={240}
            height={300}
            className="size-20 shrink-0 rounded-[20px] object-cover lg:h-[300px] lg:w-full"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className={eyebrow}>Profilul meu</p>
            <h2 id="my-profile" className={cn(display, "truncate text-2xl font-medium tracking-[-0.03em]")}>
              {creator.fullName}
            </h2>
            <p className="truncate text-sm text-white/60">
              {creator.handle} · {NICHE_LABEL[creator.niche]}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-1">
                <dt className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/50 uppercase">{s.label}</dt>
                <dd className="font-[family-name:var(--font-ls-mono)] text-xl tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
          {creator.bioSummary && <p className="text-[15px] leading-relaxed text-white/70 lg:max-w-[62ch]">{creator.bioSummary}</p>}
          {creator.audienceClusters.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className={eyebrow}>Publicul tău</p>
              <ul className="flex flex-wrap gap-2">
                {creator.audienceClusters.map((c) => (
                  <li key={c} className="rounded-full bg-[#15161C] px-3 py-1.5 text-[13px] text-white/75">
                    {AUDIENCE(c)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[13px] text-white/50">Tariful și datele le actualizează agenția ta. Scrie-le dacă s-a schimbat ceva.</p>
        </div>
      </div>
    </section>
  );
}
