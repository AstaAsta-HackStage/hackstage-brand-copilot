import Link from "next/link";
import { ROUTES } from "@/lib/routes";

/** Shell 404 (owner: P1) — keeps the light workspace canvas while P4/P5 routes land. */
export default function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 p-6">
      <p className="font-mono text-xs tracking-[0.08em] text-muted-foreground uppercase">404</p>
      <h1 className="font-display text-2xl font-semibold tracking-tight">This page isn&apos;t here yet.</h1>
      <p className="text-sm text-muted-foreground">Pick a role in the top bar, or go back to the start.</p>
      <Link href={ROUTES.home} className="mt-2 text-sm font-medium text-brand underline-offset-4 hover:underline">
        Back to start
      </Link>
    </section>
  );
}
