"use client";
/**
 * Topbar (owner: P5 since Dec 13, ex-P1) — 56px sticky, no sidebar (DESIGN.md §4.1).
 *   left: agency badge/switcher (super_admin only) · center: role pills · right: account chip/Intră/Ieși, Demo Safe, reset dot
 * - Role pills filtered by authenticated account role:
 *     creator       → Creator
 *     agency_admin  → Agenție + Brand
 *     super_admin   → Admin + Agenție + Creator + Brand
 *     logged out    → Agenție + Creator + Brand
 * - Agency switcher (<select>) is interactive ONLY for super_admin; other accounts stay scoped to their own agency.
 * - Hidden on /pitch/* so the brand Magic Link feels bespoke (DESIGN.md §1).
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Building2,
  Check,
  ChevronsUpDown,
  Clapperboard,
  LogIn,
  LogOut,
  Shield,
  Tag,
  X,
  type LucideIcon,
} from "lucide-react";
import { MOCK_AGENCIES, getCampaign } from "@/lib/mock-data";
import { createBrowserSupabase } from "@/lib/supabase/client";
import {
  agencyThemeCss,
  findAgency,
  readAgencyCookieClient,
  writeAgencyCookie,
} from "./agency-theme";
import { readDemoSafeClient, writeDemoSafeClient } from "@/lib/demo";
import {
  QUERY_KEYS,
  ROLE_ROUTES,
  ROUTES,
  roleFromPath,
  type AccountRole,
} from "@/lib/routes";
import { cn } from "@/lib/utils";

export interface TopbarSessionUser {
  email: string;
  role: AccountRole;
  agencyId: string | null;
}

type NavKey = "admin" | "agency" | "creator" | "brand";

const ALL_NAV_ITEMS: { key: NavKey; href: string; label: string; icon: LucideIcon }[] = [
  { key: "admin", href: ROUTES.admin, label: "Admin", icon: Shield },
  { key: "agency", href: ROLE_ROUTES.agency, label: "Agenție", icon: Building2 },
  { key: "creator", href: ROLE_ROUTES.creator, label: "Creator", icon: Clapperboard },
  { key: "brand", href: ROLE_ROUTES.brand, label: "Brand", icon: Tag },
];

const RESET_CONFIRM_MS = 4000;

const demoSafeListeners = new Set<() => void>();
const subscribeDemoSafe = (l: () => void) => {
  demoSafeListeners.add(l);
  return () => demoSafeListeners.delete(l);
};

function getVisibleNavKeys(role?: AccountRole | null): NavKey[] {
  if (role === "creator") return ["creator"];
  if (role === "brand") return ["brand"];
  if (role === "agency_admin") return ["agency", "brand"];
  if (role === "super_admin") return ["admin", "agency", "creator", "brand"];
  return ["agency", "creator", "brand"];
}

export function Topbar({
  cookieAgencySlug,
  presenter = false,
  sessionUser = null,
}: {
  cookieAgencySlug?: string;
  presenter?: boolean;
  sessionUser?: TopbarSessionUser | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const demoSafe = useSyncExternalStore(subscribeDemoSafe, readDemoSafeClient, () => false);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logoRef = useRef<HTMLImageElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const canSwitchAgency = sessionUser?.role === "super_admin";
  const urlAgency = findAgency(params.get(QUERY_KEYS.agency));
  const sessionAgency =
    sessionUser && !canSwitchAgency && sessionUser.agencyId
      ? MOCK_AGENCIES.find((a) => a.id === sessionUser.agencyId) ?? null
      : null;

  // Keep cookie synced when super-admin or public visitor passes ?agency=…
  useEffect(() => {
    if (!sessionAgency && urlAgency && readAgencyCookieClient() !== urlAgency.slug) {
      writeAgencyCookie(urlAgency.slug);
    }
  }, [sessionAgency, urlAgency]);

  // Inline reset confirm auto-cancels after 4s
  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), RESET_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const agency = sessionAgency ?? urlAgency ?? findAgency(cookieAgencySlug) ?? MOCK_AGENCIES[0];

  // Re-check logo load if agency changes after mount
  const logoAgencyKey = `${agency.slug}|${cookieAgencySlug ?? ""}`;
  useEffect(() => {
    const img = logoRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailedLogo(img.getAttribute("src"));
  }, [logoAgencyKey]);

  if (pathname.startsWith("/pitch")) return null;

  const activeRole = roleFromPath(pathname);
  const campaign = getCampaign(params.get(QUERY_KEYS.campaign) ?? "");
  const showLogo = Boolean(agency.logoUrl) && failedLogo !== agency.logoUrl;
  const contextCampaign = campaign && campaign.agencyId === agency.id ? campaign : null;

  const visibleKeys = new Set(getVisibleNavKeys(sessionUser?.role));
  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => visibleKeys.has(item.key));

  const withParams = (path: string, patch?: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    next.delete("next");
    Object.entries(patch ?? {}).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
    const qs = next.toString();
    return qs ? `${path}?${qs}` : path;
  };

  const switchAgency = (slug: string) => {
    if (!canSwitchAgency) return;
    const target = MOCK_AGENCIES.find((a) => a.slug === slug);
    const keepCampaign = campaign && target && campaign.agencyId === target.id;
    writeAgencyCookie(slug);
    router.push(
      withParams(pathname, {
        [QUERY_KEYS.agency]: slug,
        [QUERY_KEYS.campaign]: keepCampaign ? campaign.id : null,
      }),
    );
  };

  const toggleDemoSafe = () => {
    writeDemoSafeClient(!demoSafe);
    demoSafeListeners.forEach((l) => l());
  };

  const resetDemo = async () => {
    setConfirmReset(false);
    await fetch("/api/demo/reset", { method: "POST" });
    router.refresh();
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await createBrowserSupabase().auth.signOut();
      // A full load, so no page rendered for the signed-in account stays in the router's cache.
      window.location.assign(ROUTES.login);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 flex h-topbar items-center justify-between gap-1 border-b border-hairline bg-black/75 px-2.5 text-white backdrop-blur-xl sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 sm:px-6">
      <style>{agencyThemeCss(agency)}</style>

      {/* Left: Agency badge (interactive <select> ONLY for super_admin) */}
      <div
        className={cn(
          "relative inline-flex h-11 max-w-full items-center gap-1.5 justify-self-start rounded-full px-1 transition-colors sm:px-2",
          canSwitchAgency && "hover:bg-white/[0.06] focus-within:ring-2 focus-within:ring-brand/40",
        )}
      >
        {showLogo ? (
          // eslint-disable-next-line @next/next/no-img-element -- static agency wordmark SVG
          <img
            ref={logoRef}
            src={agency.logoUrl!}
            alt={agency.name}
            width={107}
            height={32}
            className="h-7 w-auto max-w-[78px] shrink-0 object-contain object-left sm:h-8 sm:max-w-none"
            onError={() => setFailedLogo(agency.logoUrl)}
          />
        ) : (
          <>
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: "var(--agency-accent)" }}
            />
            <span className="truncate text-[13px] font-medium tracking-[-0.02em] sm:hidden">
              {agency.name.split(" ")[0]}
            </span>
            <span className="hidden truncate text-sm font-medium tracking-[-0.02em] sm:inline">
              {agency.name}
            </span>
          </>
        )}
        {canSwitchAgency && (
          <>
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
          </>
        )}
      </div>

      {/* Center: Role switcher filtered by session role */}
      <nav
        aria-label="Rol"
        className="flex shrink-0 items-center gap-0.5 rounded-full border border-hairline bg-surface-2 px-1"
      >
        {visibleNavItems.map(({ key, href, label, icon: Icon }) => {
          const active = key === "admin" ? pathname.startsWith(ROUTES.admin) : activeRole === key;
          const targetHref = key === "admin" ? ROUTES.admin : withParams(href);
          return (
            <Link
              key={key}
              href={targetHref}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              title={label}
              className="group inline-flex h-11 min-w-[38px] items-center justify-center rounded-full focus-visible:outline-none sm:min-w-11"
            >
              <span
                className={cn(
                  "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-2 text-xs transition-colors group-focus-visible:ring-2 group-focus-visible:ring-brand/40 sm:px-3.5",
                  active ? "bg-white font-medium text-black" : "text-white/60 group-hover:text-white",
                )}
              >
                <Icon aria-hidden className={cn("size-4 shrink-0", active && "text-brand")} />
                <span className="hidden md:inline">{label}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Right: campaign context, account chip + Ieși / Intră, Demo Safe, presenter reset dot */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-0.5 justify-self-end sm:min-w-0 sm:gap-2",
          presenter && "-mr-2",
        )}
      >
        {contextCampaign && (
          <span className="hidden max-w-[10rem] truncate font-mono text-xs uppercase tracking-[0.04em] text-white/50 tabular-nums xl:inline">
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
          className="inline-flex h-11 min-w-[40px] items-center justify-center gap-1.5 rounded-full px-1 font-mono text-xs uppercase tracking-[0.04em] text-white/60 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none sm:min-w-11 sm:px-2"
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
          <span className={cn("hidden lg:inline", demoSafe && "text-white")}>Demo Safe</span>
        </button>

        {sessionUser ? (
          <div className="flex items-center gap-1.5">
            <span
              title={sessionUser.email}
              className="hidden max-w-[155px] truncate rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-white/75 xl:inline-block"
            >
              {sessionUser.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label={`Ieși din cont (${sessionUser.email})`}
              title={`Ieși (${sessionUser.email})`}
              className="inline-flex h-11 min-w-[40px] items-center justify-center gap-1.5 rounded-full px-2 font-mono text-xs text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 sm:min-w-11 sm:px-3"
            >
              <LogOut aria-hidden className="size-4 shrink-0" />
              <span className="hidden sm:inline">{signingOut ? "..." : "Ieși"}</span>
            </button>
          </div>
        ) : (
          <Link
            href={ROUTES.login}
            aria-label="Intră în cont"
            title="Intră în cont"
            className="inline-flex h-11 min-w-[40px] items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 font-mono text-xs text-white transition-colors hover:bg-white hover:text-black sm:min-w-11 sm:px-3.5"
          >
            <LogIn aria-hidden className="size-4 shrink-0" />
            <span className="hidden sm:inline">Intră</span>
          </Link>
        )}

        {!presenter ? null : confirmReset ? (
          <span role="group" aria-label="Confirmă resetarea demo-ului" className="inline-flex items-center text-xs">
            <span className="hidden pr-1 text-white/55 md:inline">Resetezi demo-ul?</span>
            <button
              type="button"
              aria-label="Confirmă resetarea"
              title="Resetează demo-ul"
              onClick={resetDemo}
              className="group inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white focus-visible:outline-none sm:size-11"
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
              className="group inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white/55 focus-visible:outline-none sm:size-11"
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
            className="group inline-flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none sm:size-11"
          >
            <span className="inline-flex size-6 items-center justify-center rounded-full group-focus-visible:ring-2 group-focus-visible:ring-brand/40">
              <span className="size-2 rounded-full bg-white/25 transition-colors group-hover:bg-white/60" />
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
