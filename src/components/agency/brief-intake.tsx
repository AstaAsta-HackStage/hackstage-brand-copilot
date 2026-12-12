"use client";
/**
 * A1 · Hero Brief Input. PDF dropzone OR brand URL + 2 one-click demo presets.
 * POST /api/brief (P2). Demo presets fall back to the mock campaigns while the route isn't live.
 */
import { Check, FileText, Link2, Loader2, Sparkles, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MOCK_BRIEF_LUMINA, MOCK_BRIEF_VOLTZ, MOCK_CAMPAIGN_IDS, getAgency, getCampaign } from "@/lib/mock-data";
import { cn, formatEur } from "@/lib/utils";
import type { AgencyTenant, BriefRequest, BriefResponse } from "@/types/schema";
import { card, display, eyebrow, withAgency } from "./labels";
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

async function postBrief(agencyId: string, input: { file?: File; url?: string; demoKey?: DemoKey }): Promise<BriefResponse> {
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
  return res.json();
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
      const data = await postBrief(agency.id, input);
      if (key && data.campaignId) writeCache("brief", key, data.campaignId);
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

  if (busy) {
    return (
      <div className={cn(card, "flex flex-col gap-5 p-8")} aria-live="polite">
        <p className={eyebrow}>Analiză în curs{slow ? " · durează ~30 secunde" : ""}</p>
        <ul className="flex flex-col gap-3">
          {STEPS.map((label, i) => (
            <li key={label} className={cn("flex items-center gap-3 text-[15px]", i > step && "text-[#9BA3B4]")}>
              {i < step ? (
                <Check className="size-4 text-[#16A34A]" />
              ) : i === step ? (
                <Loader2 className="size-4 animate-spin text-brand" />
              ) : (
                <span className="size-4 rounded-full border border-[#E4E4E7]" />
              )}
              {label}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className={cn(card, "flex flex-col gap-5 p-6")}>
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
            "flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#D4D4D8] px-6 py-10 text-center transition-colors",
            dragging ? "border-brand bg-brand/5" : "hover:border-[#A1A1AA] hover:bg-[#FAFAF9]",
          )}
        >
          <Upload className="size-6 text-[#71717A]" />
          <span className="text-[15px] font-medium">Trage aici PDF-ul brief-ului</span>
          <span className="text-sm text-[#71717A]">sau apasă pentru a alege fișierul</span>
        </button>
        <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />

        {file && (
          <div className="flex items-center gap-3 rounded-lg bg-[#F8F7F4] px-3 py-2 text-sm">
            <FileText className="size-4 text-brand" />
            <span className="flex-1 truncate">{file.name}</span>
            <button type="button" aria-label="Elimină fișierul" onClick={() => setFile(null)} className="text-[#71717A] hover:text-[#09090B]">
              <X className="size-4" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-3 text-xs text-[#9BA3B4]">
          <span className="h-px flex-1 bg-[#E4E4E7]" />
          sau
          <span className="h-px flex-1 bg-[#E4E4E7]" />
        </div>

        <form
          className="flex gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) run(file ? { file } : { url: url.trim() });
          }}
        >
          <label className="flex h-11 flex-1 items-center gap-2 rounded-lg border border-[#E4E4E7] px-3 focus-within:border-brand">
            <Link2 className="size-4 text-[#71717A]" />
            <input
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (e.target.value) setFile(null);
              }}
              placeholder="https://site-ul-brandului.ro"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-[#9BA3B4]"
            />
          </label>
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-11 rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground transition-opacity disabled:opacity-40"
          >
            Analizează brief-ul
          </button>
        </form>

        {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <span className="text-[#71717A]">Demo rapid:</span>
        {DEMOS.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => run({ demoKey: d.key }, d.fallbackId)}
            className="inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-4 py-1.5 transition-colors hover:border-brand hover:text-brand"
          >
            <Sparkles className="size-3.5" />
            <span className={display}>{d.label}</span>
            <span className="font-mono text-xs tabular-nums text-[#71717A]">{formatEur(d.budget)}</span>
          </button>
        ))}
        {demoElsewhere && <span className="basis-full text-center text-xs text-[#71717A]">Demo-urile se deschid în {DEMO_OWNER.name}.</span>}
      </div>
    </div>
  );
}
