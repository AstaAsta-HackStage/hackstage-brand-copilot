"use client";
/**
 * Topbar (owner: P1) — 56px, no sidebar.
 * [agency logo/selector]  ·  🏢 Agenție · 🎬 Creator · 🏷 Brand  ·  [Demo Safe] [reset]
 * Keeps ?agency & ?campaign when switching roles. STRUCTURE — P6 styles per DESIGN.md.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { MOCK_AGENCIES } from "@/lib/mock-data";
import { readDemoSafeClient, writeDemoSafeClient } from "@/lib/demo";
import { QUERY_KEYS, ROLE_ROUTES, roleFromPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/schema";

const ROLE_LABELS: Record<Role, string> = { agency: "🏢 Agenție", creator: "🎬 Creator", brand: "🏷 Brand" };

// Inlined at build time (must stay a direct `process.env.NEXT_PUBLIC_…` reference).
// Low-stakes demo guard, not auth — see .env.example.
const DEMO_RESET_SECRET = process.env.NEXT_PUBLIC_DEMO_RESET_SECRET;

const demoSafeListeners = new Set<() => void>();
const subscribeDemoSafe = (l: () => void) => {
  demoSafeListeners.add(l);
  return () => demoSafeListeners.delete(l);
};

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const activeRole = roleFromPath(pathname);
  const agency = MOCK_AGENCIES.find((a) => a.slug === params.get(QUERY_KEYS.agency)) ?? MOCK_AGENCIES[0];

  // Cookie-backed toggle (readable by route handlers too)
  const demoSafe = useSyncExternalStore(subscribeDemoSafe, readDemoSafeClient, () => false);

  // White-label: expose the agency color as --brand
  useEffect(() => {
    document.documentElement.style.setProperty("--brand", agency.primaryColor);
  }, [agency.primaryColor]);

  const withParams = (path: string, patch?: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch ?? {}).forEach(([k, v]) => next.set(k, v));
    const qs = next.toString();
    return qs ? `${path}?${qs}` : path;
  };

  return (
    <header className="sticky top-0 z-50 flex h-topbar items-center justify-between gap-4 border-b bg-background/80 px-4 backdrop-blur">
      <select
        aria-label="Agenție activă"
        className="rounded-md bg-transparent text-sm font-semibold"
        value={agency.slug}
        onChange={(e) => router.push(withParams(pathname, { [QUERY_KEYS.agency]: e.target.value }))}
      >
        {MOCK_AGENCIES.map((a) => (
          <option key={a.id} value={a.slug}>
            {a.name}
          </option>
        ))}
      </select>

      <nav className="flex items-center gap-1 rounded-full bg-muted p-1 text-sm">
        {(Object.keys(ROLE_ROUTES) as Role[]).map((role) => (
          <Link
            key={role}
            href={withParams(ROLE_ROUTES[role])}
            className={cn(
              "rounded-full px-3 py-1 transition-colors",
              activeRole === role ? "bg-background font-medium shadow-sm" : "text-muted-foreground",
            )}
          >
            {ROLE_LABELS[role]}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-2 text-xs">
        <label className="flex cursor-pointer items-center gap-1 text-muted-foreground">
          <input
            type="checkbox"
            checked={demoSafe}
            onChange={(e) => {
              writeDemoSafeClient(e.target.checked);
              demoSafeListeners.forEach((l) => l());
            }}
          />
          Demo Safe
        </label>
        <button
          type="button"
          aria-label="Reset demo"
          title="Reset demo"
          className="size-2 rounded-full bg-muted-foreground/20"
          onClick={() =>
            fetch("/api/demo/reset", {
              method: "POST",
              headers: DEMO_RESET_SECRET ? { "x-demo-secret": DEMO_RESET_SECRET } : undefined,
            }).then(() => router.refresh())
          }
        />
      </div>
    </header>
  );
}
