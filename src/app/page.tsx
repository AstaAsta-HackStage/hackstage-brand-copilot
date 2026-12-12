import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ROUTES } from "@/lib/routes";

/**
 * Landing (owner: P1) · DESIGN.md v2 "Studio Noir": black stage, big tight Manrope headline,
 * IBM Plex Mono micro-labels with (01) counters, one primary CTA (white pill), role cards that invert on hover.
 */
const mono = "font-mono text-[11px] uppercase tracking-[0.04em] tabular-nums";

const ROLES = [
  {
    href: ROUTES.creator,
    n: "02",
    title: "Creator",
    body: "Oferta, ideile de clip și pre-check-ul video ANPC, pe telefon.",
  },
  {
    href: ROUTES.brand,
    n: "03",
    title: "Brand",
    body: "Propunerea interactivă și camera de livrare verificată.",
  },
] as const;

export default function Home() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-14 px-5 py-14 sm:px-8 sm:py-20">
      <div className="flex flex-col gap-7">
        <p className={`${mono} text-ink-3`}>(01) White-label · Brand partnerships</p>
        <h1 className="max-w-4xl text-[clamp(44px,6.4vw,96px)] leading-[0.95] font-medium tracking-[-0.04em] text-white">
          Brief-ul intră.
          <br />
          <span className="text-ink-4">Creatorii potriviți ies.</span>
        </h1>
        <p className="max-w-xl text-[15px] leading-relaxed text-ink-2 sm:text-[17px]">
          Agenția încarcă brief-ul brandului. Verificăm reputația, alegem creatorii care nu își dublează publicul și
          trimitem brandului o propunere gata de aprobat.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link
            href={ROUTES.agency}
            className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Deschide workspace-ul agenției
            <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <p className={`${mono} text-ink-3`}>Brief • Risc • Match • Pitch • QA</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ROLES.map((r) => (
          <Link
            key={r.href}
            href={r.href}
            className="group flex min-h-36 flex-col justify-between gap-6 rounded-[28px] border border-white/[0.07] bg-surface p-6 transition-colors duration-300 hover:bg-white hover:text-black focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            <div className="flex items-start justify-between">
              <span className={`${mono} text-ink-3 transition-colors duration-300 group-hover:text-black/50`}>({r.n})</span>
              <ArrowUpRight aria-hidden className="size-5 text-ink-3 transition-colors duration-300 group-hover:text-black" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[clamp(24px,2.4vw,32px)] leading-none font-medium tracking-[-0.03em]">{r.title}</span>
              <span className="text-sm leading-relaxed text-ink-2 transition-colors duration-300 group-hover:text-black/65">
                {r.body}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
