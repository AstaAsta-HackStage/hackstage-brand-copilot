"use client";
/** P4 · Error screen for /agency/* and /creator/* (Studio Noir, phone-first): what happened + retry. */
import { RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function RouteError({ error, retry, home }: { error: unknown; retry: () => void; home: { href: string; label: string } }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => console.error("[p4] page error", error), [error]);
  return (
    <section role="alert" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-16">
      <p className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/50 uppercase">(eroare)</p>
      <h1 className="text-[clamp(30px,8vw,48px)] leading-[0.95] font-medium tracking-[-0.04em] text-white">Pagina nu s-a încărcat.</h1>
      <p className="text-[15px] leading-relaxed text-white/70">
        Probabil e o problemă de conexiune sau serverul răspunde greu. Datele tale sunt în siguranță; încearcă din nou.
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            retry();
            window.setTimeout(() => setBusy(false), 1500);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black disabled:opacity-60"
        >
          <RotateCw className={busy ? "size-4 animate-spin" : "size-4"} aria-hidden /> Încearcă din nou
        </button>
        <Link href={home.href} className="inline-flex min-h-[44px] items-center rounded-full bg-[#15161C] px-5 text-sm text-white/80 hover:bg-white hover:text-black">
          {home.label}
        </Link>
      </div>
    </section>
  );
}
