import Link from "next/link";
import { ROUTES } from "@/lib/routes";

/** Landing (owner: P1). Placeholder until 17:00 merge — pick a role. */
export default function Home() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">HackStage Brand Copilot</h1>
      <p className="text-muted-foreground">White-label brand partnerships for talent agencies.</p>
      <div className="flex gap-3 text-sm">
        <Link className="rounded-md bg-primary px-4 py-2 text-primary-foreground" href={ROUTES.agency}>
          Open agency workspace
        </Link>
        <Link className="rounded-md px-4 py-2 text-muted-foreground" href={ROUTES.creator}>
          Creator
        </Link>
        <Link className="rounded-md px-4 py-2 text-muted-foreground" href={ROUTES.brand}>
          Brand
        </Link>
      </div>
    </section>
  );
}
