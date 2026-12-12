"use client";
/**
 * Topbar (owner: P1) — 56px sticky, no sidebar (DESIGN.md §4.1).
 *   left: agency switcher (color dot + name)  ·  center: role pills  ·  right: campaign context, Demo Safe, reset dot
 * - Role pills keep ?agency & ?campaign (and any other params).
 * - Switching agency drops ?campaign when that campaign belongs to another tenant.
 * - Active agency: ?agency  >  hs_agency cookie (passed in by ShellTopbar)  >  Wave. Switching writes the cookie;
 *   ShellTopbar themes --brand on the server from it, this <style> re-applies it when ?agency overrides.
 * - Hidden on /pitch/* so the brand Magic Link feels bespoke (DESIGN.md §1).
 * - Mobile (390px): role pills are icon-only, labels from `sm` up; Demo Safe label from `sm` up.
 * - A11y: every control is a ≥44×44 hit area (h-11/min-w-11/size-11); small visuals (36px pills, 24px circles,
 *   8px reset dot) sit inside as spans so the look is unchanged. No text below 12px.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Building2, Check, ChevronsUpDown, Clapperboard, Tag, X, type LucideIcon } from "lucide-react";
import { MOCK_AGENCIES, getCampaign } from "@/lib/mock-data";
import { agencyThemeCss, findAgency, readAgencyCookieClient, writeAgencyCookie } from "./agency-theme";
import { readDemoSafeClient, writeDemoSafeClient } from "@/lib/demo";
import { QUERY_KEYS, ROLE_ROUTES, roleFromPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/schema";

const ROLES: { role: Role; label: string; icon: LucideIcon }[] = [
  { role: "agency", label: "Agenție", icon: Building2 },
  { role: "creator", label: "Creator", icon: Clapperboard },
  { role: "brand", label: "Brand", icon: Tag },
];

const RESET_CONFIRM_MS = 4000;

const demoSafeListeners = new Set<() => void>();
const subscribeDemoSafe = (l: () => void) => {
  demoSafeListeners.add(l);
  return () => demoSafeListeners.delete(l);
};

/** `presenter`: the server verified the httpOnly hs_presenter cookie (GET /api/demo/unlock); only then is the reset dot rendered. */
export function Topbar({ cookieAgencySlug, presenter = false }: { cookieAgencySlug?: string; presenter?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const demoSafe = useSyncExternalStore(subscribeDemoSafe, readDemoSafeClient, () => false);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logoRef = useRef<HTMLImageElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const urlAgency = findAgency(params.get(QUERY_KEYS.agency));

  // A shared link with ?agency=… becomes the remembered agency too
  useEffect(() => {
    if (urlAgency && readAgencyCookieClient() !== urlAgency.slug) writeAgencyCookie(urlAgency.slug);
  }, [urlAgency]);

  // Inline reset confirm auto-cancels after 4s
  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), RESET_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirmReset]);

  // An SSR'd <img> can fail before hydration, when onError isn't attached yet: check after mount and on agency change.
  const logoAgencyKey = `${urlAgency?.slug ?? ""}|${cookieAgencySlug ?? ""}`;
  useEffect(() => {
    const img = logoRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailedLogo(img.getAttribute("src"));
  }, [logoAgencyKey]);

  if (pathname.startsWith("/pitch")) return null;

  const activeRole = roleFromPath(pathname);
  const agency = urlAgency ?? findAgency(cookieAgencySlug) ?? MOCK_AGENCIES[0];
  const campaign = getCampaign(params.get(QUERY_KEYS.campaign) ?? "");
  // Logo with name fallback: a logo URL that failed to load is remembered so the bar shows dot + name instead.
  const showLogo = Boolean(agency.logoUrl) && failedLogo !== agency.logoUrl;
  // Never label the bar with another tenant's campaign (Wave + ?campaign=<Trotix> renders Wave's own room).
  const contextCampaign = campaign && campaign.agencyId === agency.id ? campaign : null;

  const withParams = (path: string, patch?: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch ?? {}).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
    const qs = next.toString();
    return qs ? `${path}?${qs}` : path;
  };

  const switchAgency = (slug: string) => {
    const target = MOCK_AGENCIES.find((a) => a.slug === slug);
    const keepCampaign = campaign && target && campaign.agencyId === target.id;
    writeAgencyCookie(slug);
    router.push(withParams(pathname, { [QUERY_KEYS.agency]: slug, [QUERY_KEYS.campaign]: keepCampaign ? campaign.id : null }));
  };

  const toggleDemoSafe = () => {
    writeDemoSafeClient(!demoSafe);
    demoSafeListeners.forEach((l) => l());
  };

  const resetDemo = async () => {
    setConfirmReset(false);
    // Auth = the httpOnly hs_presenter cookie (same-origin, sent automatically); no secret in the bundle.
    await fetch("/api/demo/reset", { method: "POST" });
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 flex h-topbar items-center justify-between gap-2 border-b border-hairline bg-black/70 px-3 text-white backdrop-blur-xl sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-4 sm:px-6">
      {/* White-label accent for the whole app (--brand for Tailwind, --agency-accent per DESIGN.md). */}
      <style>{agencyThemeCss(agency)}</style>

      {/* Agency switcher — native select overlaid for a11y + native mobile picker */}
      <div className="relative inline-flex h-11 min-w-11 max-w-full items-center gap-2 justify-self-start rounded-full px-1.5 transition-colors hover:bg-white/[0.06] focus-within:ring-2 focus-within:ring-brand/40 sm:px-2">
        {showLogo ? (
          // White-label logo (P6 on-dark SVG, 320×96): 32 px tall ≈ 107 px wide. Falls back to dot + name if it fails.
          // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, next/image adds nothing here
          <img
            ref={logoRef}
            src={agency.logoUrl!}
            alt={agency.name}
            width={107}
            height={32}
            className="h-8 w-auto shrink-0"
            onError={() => setFailedLogo(agency.logoUrl)}
          />
        ) : (
          <>
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: "var(--agency-accent)" }} />
            {/* 390 px: first word only ("Wave", "Nova") so the name never ends in "…" next to the role pills. */}
            <span className="truncate text-[13px] font-medium tracking-[-0.02em] sm:hidden">{agency.name.split(" ")[0]}</span>
            <span className="hidden truncate text-sm font-medium tracking-[-0.02em] sm:inline">{agency.name}</span>
          </>
        )}
        <ChevronsUpDown aria-hidden className="hidden size-3.5 shrink-0 text-white/50 sm:block" />
        <select
          aria-label="Agenție activă"
          className="absolute inset-0 cursor-pointer appearance-none bg-surface-2 text-white opacity-0 focus-visible:outline-none"
          value={agency.slug}
          onChange={(e) => switchAgency(e.target.value)}
        >
          {MOCK_AGENCIES.map((a) => (
            <option key={a.id} value={a.slug}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Role switcher */}
      {/* Links are the 44px-tall hit areas (px-1 only: they fill the group's height); the 36px pill is the inner span */}
      <nav aria-label="Rol" className="flex shrink-0 items-center gap-0.5 rounded-full border border-hairline bg-surface-2 px-1">
        {ROLES.map(({ role, label, icon: Icon }) => {
          const active = activeRole === role;
          return (
            <Link
              key={role}
              href={withParams(ROLE_ROUTES[role])}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              title={label}
              className="group inline-flex h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-none"
            >
              <span
                className={cn(
                  "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-brand/40 sm:px-3.5",
                  active
                    ? "bg-white font-medium text-black"
                    : "text-white/55 group-hover:text-white",
                )}
              >
                <Icon aria-hidden className={cn("size-4 shrink-0", active && "text-brand")} />
                <span className="hidden sm:inline">{label}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Context + demo controls. -mr-2.5 (presenter only): the 44px reset hit area eats into the bar padding so the dot keeps its old spot. */}
      <div className={cn("flex shrink-0 items-center gap-0 justify-self-end sm:min-w-0 sm:gap-3", presenter && "-mr-2.5")}>
        {contextCampaign && (
          <span className="hidden max-w-[12rem] truncate font-mono text-xs tracking-[0.04em] text-white/50 uppercase tabular-nums lg:inline">
            {contextCampaign.brandName}
          </span>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={demoSafe}
          aria-label="Mod demo sigur"
          title="Mod demo sigur: rutele AI răspund din cache"
          onClick={toggleDemoSafe}
          className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-1 font-mono text-xs tracking-[0.04em] text-white/55 uppercase transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
        >
          <span
            aria-hidden
            className={cn(
              "relative h-[18px] w-8 shrink-0 rounded-full transition-colors",
              demoSafe ? "bg-brand" : "bg-white/15",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 size-3.5 rounded-full bg-white shadow-sm transition-transform",
                demoSafe && "translate-x-3.5",
              )}
            />
          </span>
          <span className={cn("hidden sm:inline", demoSafe && "text-white")}>Demo Safe</span>
        </button>
        {/* Hidden-in-plain-sight reset: 8px dot (44px hit area) → inline "Reset demo? ✓ ✕" (44px each, 24px visual circle) */}
        {!presenter ? null : confirmReset ? (
          <span role="group" aria-label="Confirmă resetarea demo-ului" className="inline-flex items-center text-xs">
            <span className="hidden pr-1 text-white/55 min-[400px]:inline">Resetezi demo-ul?</span>
            <button
              type="button"
              aria-label="Confirmă resetarea"
              title="Resetează demo-ul"
              onClick={resetDemo}
              className="group inline-flex size-11 shrink-0 items-center justify-center rounded-full text-white focus-visible:outline-none"
            >
              <span className="inline-flex size-6 items-center justify-center rounded-full transition-colors group-hover:bg-white/10 group-focus-visible:ring-2 group-focus-visible:ring-brand/40">
                <Check aria-hidden className="size-3.5" />
              </span>
            </button>
            <button
              type="button"
              aria-label="Anulează resetarea"
              title="Anulează"
              autoFocus
              onClick={() => setConfirmReset(false)}
              className="group inline-flex size-11 shrink-0 items-center justify-center rounded-full text-white/55 focus-visible:outline-none"
            >
              <span className="inline-flex size-6 items-center justify-center rounded-full transition-colors group-hover:bg-white/10 group-focus-visible:ring-2 group-focus-visible:ring-brand/40">
                <X aria-hidden className="size-3.5" />
              </span>
            </button>
          </span>
        ) : (
          <button
            type="button"
            aria-label="Resetează demo-ul"
            title="Resetează demo-ul"
            onClick={() => setConfirmReset(true)}
            className="group inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none"
          >
            <span className="inline-flex size-6 items-center justify-center rounded-full group-focus-visible:ring-2 group-focus-visible:ring-brand/40">
              <span className="size-2 rounded-full bg-white/20 transition-colors group-hover:bg-white/50" />
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
