import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ROUTES } from "@/lib/routes";

/** Shell 404 (owner: P1): Studio Noir, Romanian. Also shown for unknown campaign ids. */
export default function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
      <p className="font-mono text-xs tracking-[0.04em] text-white/50 uppercase tabular-nums">(404)</p>
      <h1 className="text-[clamp(30px,3.6vw,48px)] leading-[0.95] font-medium tracking-[-0.04em] text-white">
        Pagina nu există.
      </h1>
      <p className="text-[15px] leading-relaxed text-white/70">
        Linkul e greșit sau campania a fost ștearsă. Alege un rol din bara de sus sau întoarce-te la început.
      </p>
      <Link
        href={ROUTES.home}
        className="group mt-2 inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black"
      >
        Înapoi la început
        <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
      </Link>
    </section>
  );
}
