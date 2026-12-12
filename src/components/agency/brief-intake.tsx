"use client";
/**
 * A1 · Hero Brief Input. PDF dropzone OR brand URL + 2 one-click demo presets.
 * POST /api/brief (P2). Demo presets fall back to the mock campaigns while the route isn't live.
 */
import { ArrowUpRight, FileText, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MOCK_BRIEF_LUMINA, MOCK_BRIEF_VOLTZ, MOCK_CAMPAIGN_IDS, getAgency, getCampaign } from "@/lib/mock-data";
import { cn, formatEur } from "@/lib/utils";
import type { AgencyTenant, BriefRequest, BriefResponse } from "@/types/schema";
import { withAgency } from "./labels";
import { dropCache, fileKey, readCache, urlKey, writeCache } from "./rerun-cache";

type DemoKey = NonNullable<BriefRequest["demoKey"]>;

const DEMOS: { key: DemoKey; label: string; budget: number; fallbackId: string }[] = [
  { key: "energy_drink", label: "VOLTZ Zero", budget: MOCK_BRIEF_VOLTZ.budgetEur, fallbackId: MOCK_CAMPAIGN_IDS.voltz },
  { key: "lumina_skin", label: "Lumina Skin", budget: MOCK_BRIEF_LUMINA.budgetEur, fallbackId: MOCK_CAMPAIGN_IDS.lumina },
];

/** The demo campaigns belong to one tenant (Wave); fallbacks open them under that tenant so data and theme match. */
const DEMO_OWNER = getAgency(getCampaign(MOCK_CAMPAIGN_IDS.voltz)?.agencyId ?? "");

const STEPS = ["Citesc brief-ul", "Verific reputația brandului", "Caut creatori fără audiență dublată"];

class BriefError extends Error {
  constructor(readonly userMessage: string | null) {
    super(userMessage ?? "brief failed");
  }
}

const MAX_BRIEF_BYTES = 4 * 1024 * 1024; // P2 route limit (Vercel refuses bodies > 4.5 MB before it runs)

/**
 * P2 marks every cached /api/brief answer with `x-brief-fallback` (SYNC_LOG 19:13). Demo Safe is a choice,
 * not a failure, so it gets a neutral note; the others say what happened. `preset` (demo buttons) says nothing.
 */
type Notice = { text: string; tone: "info" | "warn" };
function fallbackNotice(reason: string | null): Notice {
  switch (reason) {
    case "demo-safe":
      return { text: "Demo Safe e pornit: am deschis brief-ul demo.", tone: "info" };
    case "limit":
      return { text: "Ai atins limita de analize live pentru acum. Am deschis brief-ul demo.", tone: "warn" };
    case "save-failed":
      return { text: "Nu am putut salva campania nouă. Am deschis brief-ul demo.", tone: "warn" };
    default:
      return { text: "Analiza live n-a mers, am deschis brief-ul demo.", tone: "warn" };
  }
}

async function postBrief(
  agencyId: string,
  input: { file?: File; url?: string; demoKey?: DemoKey },
): Promise<{ data: BriefResponse; fallback: string | null }> {
  let res: Response;
  if (input.file) {
    const body = new FormData();
    body.set("file", input.file);
    body.set("agencyId", agencyId);
    res = await fetch("/api/brief", { method: "POST", body });
  } else {
    res = await fetch("/api/brief", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agencyId, url: input.url, demoKey: input.demoKey } satisfies BriefRequest),
    });
  }
  if (!res.ok) {
    // P2: 400/502 carry an ApiError message that is safe to show; Vercel's 413 (>4.5 MB) has no JSON
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new BriefError(res.status === 413 ? "PDF-ul e prea mare (maxim 4 MB)." : (body?.error ?? null));
  }
  return { data: (await res.json()) as BriefResponse, fallback: res.headers.get("x-brief-fallback") };
}

export function BriefIntake({ agency }: { agency: AgencyTenant }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null); // shown on the busy panel before a fallback redirect
  const [slow, setSlow] = useState(false); // live PDF/URL extraction takes 20–35 s, demo presets a few ms

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), slow ? 9000 : 900);
    return () => clearInterval(t);
  }, [busy, slow]);

  const go = (campaignId: string, slug = agency.slug) => router.push(withAgency(`/agency/campaigns/${campaignId}`, slug));
  const goDemo = (campaignId: string) => go(campaignId, DEMO_OWNER?.slug ?? agency.slug);
  const demoElsewhere = DEMO_OWNER && DEMO_OWNER.id !== agency.id;

  async function run(input: { file?: File; url?: string; demoKey?: DemoKey }, fallbackId?: string) {
    setError(null);
    setNotice(null);
    setStep(0);
    setSlow(!input.demoKey);
    setBusy(true);
    const minDelay = new Promise((r) => setTimeout(r, 2400)); // let the steps read on stage
    try {
      // Same PDF / URL again (rehearsals): reopen its campaign instead of paying Gemini + Exa twice
      const key = input.demoKey ? null : `${agency.id}:${input.file ? await fileKey(input.file) : urlKey(input.url ?? "")}`;
      const cachedId = key ? readCache<string>("brief", key) : null;
      if (key && cachedId) {
        const still = await fetch(`/api/campaigns/${cachedId}`, { method: "GET" }).then((r) => r.ok, () => false);
        if (still) {
          await minDelay;
          return go(cachedId);
        }
        dropCache("brief", key);
      }
      const { data, fallback } = await postBrief(agency.id, input);
      // P2 answers 200 + the demo brief instead of a live analysis (Demo Safe, per-IP limit, AI down): say why,
      // open the demo campaign under its owner, and do not remember it as this PDF / URL's result.
      if (!input.demoKey && data.meta?.source !== "live" && data.campaignId) {
        setNotice(fallbackNotice(fallback));
        await Promise.all([minDelay, new Promise((r) => setTimeout(r, 1800))]);
        return goDemo(data.campaignId);
      }
      // Remember only real analyses: when P2 falls back to a cached demo answer (Gemini / Exa down) the next
      // try with the same PDF / URL must call the live route again, not reopen the demo campaign.
      if (key && data.campaignId && data.meta?.source === "live") writeCache("brief", key, data.campaignId);
      await minDelay;
      // demo presets always answer with the seeded (Wave) campaigns → open them under their owner tenant
      if (data.campaignId) return input.demoKey ? goDemo(data.campaignId) : go(data.campaignId);
      if (fallbackId) return goDemo(fallbackId);
      throw new BriefError(null);
    } catch (err) {
      await minDelay;
      if (fallbackId) return goDemo(fallbackId);
      setBusy(false);
      setError(
        (err instanceof BriefError && err.userMessage) ||
          "Nu am putut analiza brief-ul acum. Încearcă din nou sau folosește unul dintre brief-urile demo.",
      );
    }
  }

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (f.type !== "application/pdf") return setError("Brief-ul trebuie să fie un PDF.");
    if (f.size > MAX_BRIEF_BYTES) return setError("PDF-ul e prea mare (maxim 4 MB).");
    setError(null);
    setFile(f);
    setUrl("");
  };

  const canSubmit = !busy && (file !== null || /^https?:\/\/\S+\.\S+/.test(url.trim()));

  const label = "font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] uppercase";
  const pill = "inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-[14px] font-medium transition-colors";

  if (busy) {
    return (
      <section className="flex flex-col gap-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-8 text-white md:p-12" aria-live="polite">
        <p className={`${label} text-white/50`}>analiză în curs{slow ? " · ~30 s" : ""}</p>
        {notice && (
          <p
            role="status"
            className={cn(
              "self-start rounded-full border px-4 py-2 text-sm",
              notice.tone === "info" ? "border-white/15 bg-white/[0.06] text-white/80" : "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]",
            )}
          >
            {notice.text}
          </p>
        )}
        <ul className="flex flex-col gap-1">
          {STEPS.map((l, i) => (
            <li
              key={l}
              className={cn(
                "flex items-baseline gap-5 text-[clamp(26px,3.4vw,44px)] leading-tight font-medium tracking-[-0.03em] transition-colors duration-500",
                i < step ? "text-white/35" : i === step ? "text-white" : "text-white/15",
              )}
            >
              <span className={`${label} w-8 text-white/40 tabular-nums`}>{String(i + 1).padStart(2, "0")}</span>
              {l}
              {i === step && <Loader2 className="size-5 animate-spin self-center text-[var(--brand)]" />}
            </li>
          ))}
        </ul>
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-white transition-all duration-700" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-[clamp(30px,3.6vw,48px)] leading-none font-medium tracking-[-0.035em]">Începe cu brief-ul</h2>
        <span className={`${label} text-white/50`}>pdf ≤ 4 mb · sau link</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files[0]);
          }}
          className={cn(
            "group relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-[28px] p-7 text-left transition-colors duration-300",
            dragging ? "bg-[var(--brand)] text-white" : "bg-[#15161C] hover:bg-white hover:text-black",
          )}
        >
          <span className={`${label} opacity-60`}>(01) pdf</span>
          <span className="text-[clamp(28px,3vw,40px)] leading-[1.05] font-medium tracking-[-0.03em]">{file ? file.name : "Trage brief-ul aici"}</span>
          <span className="flex items-center justify-between">
            <span className="text-[14px] opacity-70">{file ? "Pregătit pentru analiză" : "sau apasă pentru a alege fișierul"}</span>
            <span className="grid size-11 place-items-center rounded-full bg-white text-black transition-transform duration-300 group-hover:rotate-45 group-hover:bg-black group-hover:text-white">
              <ArrowUpRight className="size-5" />
            </span>
          </span>
        </button>
        <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />

        <form
          className="flex min-h-[240px] flex-col justify-between gap-6 rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) run(file ? { file } : { url: url.trim() });
          }}
        >
          <span className={`${label} text-white/60`}>(02) site-ul brandului</span>
          <input
            type="url"
            aria-label="Linkul site-ului brandului"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (e.target.value) setFile(null);
            }}
            placeholder="https://"
            className="w-full border-b border-white/15 bg-transparent pb-3 text-[clamp(22px,2.2vw,30px)] font-medium tracking-[-0.02em] outline-none placeholder:text-white/25 focus:border-white"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            {file ? (
              <button type="button" onClick={() => setFile(null)} className={`${pill} bg-white/10 hover:bg-white/15`}>
                <X className="size-4" /> Elimină PDF
              </button>
            ) : (
              <span className="text-[14px] text-white/50">buget, reguli, risc</span>
            )}
            <button type="submit" disabled={!canSubmit} className={`${pill} bg-white text-black hover:bg-white/85 disabled:opacity-30`}>
              Analizează <ArrowUpRight className="size-4" />
            </button>
          </div>
        </form>
      </div>

      {error && <p className="rounded-2xl bg-[#DC2626]/15 px-5 py-3 text-[14px] text-[#F87171]">{error}</p>}

      {/* The demo briefs are Wave's campaigns: other tenants (Nova) don't get buttons that open another agency */}
      {!demoElsewhere && (
      <div className="flex flex-wrap items-center gap-3">
        <span className={`${label} mr-2 text-white/50`}>demo rapid</span>
        {DEMOS.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => run({ demoKey: d.key }, d.fallbackId)}
            className={`${pill} bg-[#15161C] hover:bg-white hover:text-black`}
          >
            <FileText className="size-4 opacity-60" />
            {d.label}
            <span className="font-[family-name:var(--font-ls-mono)] text-[12px] tabular-nums opacity-60">{formatEur(d.budget)}</span>
          </button>
        ))}
      </div>
      )}
    </section>
  );
}
