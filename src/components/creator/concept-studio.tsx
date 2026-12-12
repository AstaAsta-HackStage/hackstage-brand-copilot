"use client";
/**
 * C2 · Concept Studio: 3 TikTok/Reels ideas tailored to the creator, each with a voiceover preview
 * (POST /api/voiceover, P3) and the EU AI Act label. Falls back to the browser's speech synthesis
 * when no ElevenLabs audio is available.
 */
import { ChevronDown, Loader2, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { card, display, eyebrow } from "@/components/agency/labels";
import { cn } from "@/lib/utils";
import type { TikTokConcept, VoiceoverRequest, VoiceoverResponse } from "@/types/schema";

const voiceText = (c: TikTokConcept) => [c.hook0to3s, ...c.scriptBeats.map((b) => b.voiceover)].join(" ").slice(0, 1200);

function AiBadge({ label }: { label: string }) {
  return <span className="rounded-full border border-white/[0.08] bg-[#0B0C10] px-2 py-0.5 font-[family-name:var(--font-ls-mono)] text-[11px] text-white/55">{label}</span>;
}

function VoiceButton({ concept, campaignId }: { concept: TikTokConcept; campaignId: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [note, setNote] = useState<string | null>(null);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    },
    [],
  );

  const speakFallback = () => {
    const synth = window.speechSynthesis;
    if (!synth) {
      setState("idle");
      setNote("Previzualizarea audio nu e disponibilă pe acest dispozitiv.");
      return;
    }
    const u = new SpeechSynthesisUtterance(voiceText(concept));
    u.lang = "ro-RO";
    u.rate = 1.05;
    u.onend = () => setState("idle");
    synth.cancel();
    synth.speak(u);
    setState("playing");
    setNote("Voce sintetică a browserului (ElevenLabs indisponibil acum).");
  };

  async function toggle() {
    if (state === "playing") {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setState("idle");
      return;
    }
    setNote(null);
    if (audioRef.current) {
      void audioRef.current.play();
      setState("playing");
      return;
    }
    setState("loading");
    let url = concept.audioUrl ?? "";
    if (!url) {
      try {
        const res = await fetch("/api/voiceover", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ conceptId: concept.id, text: voiceText(concept), campaignId, creatorId: concept.creatorId } satisfies VoiceoverRequest & {
            campaignId: string;
            creatorId: string;
          }),
        });
        if (res.ok) url = ((await res.json()) as VoiceoverResponse).audioUrl;
      } catch {
        /* fall through to browser voice */
      }
    }
    if (!url) return speakFallback();
    const audio = new Audio(url);
    audio.onended = () => setState("idle");
    audio.onerror = () => {
      audioRef.current = null;
      speakFallback();
    };
    audioRef.current = audio;
    try {
      await audio.play();
      setState("playing");
    } catch {
      audioRef.current = null;
      speakFallback();
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={toggle}
        className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-brand bg-brand/5 px-4 text-sm font-medium text-[color-mix(in_oklab,var(--brand),white_45%)]"
      >
        {state === "loading" ? <Loader2 className="size-4 animate-spin" /> : state === "playing" ? <Pause className="size-4" /> : <Play className="size-4" />}
        {state === "playing" ? "Oprește" : "Ascultă voiceover-ul"}
      </button>
      {note && <p className="text-[11px] text-white/55">{note}</p>}
    </div>
  );
}

export function ConceptStudio({ concepts, campaignId }: { concepts: TikTokConcept[]; campaignId: string }) {
  const [open, setOpen] = useState<string | null>(concepts[0]?.id ?? null);

  if (concepts.length === 0) {
    return <p className="py-6 text-center text-sm text-white/55">Ideile pentru tine sunt în pregătire.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {concepts.map((c, i) => {
        const isOpen = open === c.id;
        return (
          <li key={c.id} className={cn(card, "overflow-hidden")}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : c.id)}
              className="flex min-h-[56px] w-full items-center gap-3 p-4 text-left"
            >
              <span className="font-[family-name:var(--font-ls-mono)] text-xs text-white/40 tabular-nums">0{i + 1}</span>
              <span className={cn(display, "flex-1 text-[15px] font-semibold")}>{c.title}</span>
              <ChevronDown className={cn("size-4 shrink-0 text-white/55 transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <div className="flex flex-col gap-4 border-t border-white/[0.06] p-4">
                <div className="flex flex-col gap-1">
                  <span className={eyebrow}>Hook · 0–3s</span>
                  <p className={cn(display, "text-lg leading-snug font-medium")}>„{c.hook0to3s}”</p>
                </div>
                <ol className="flex flex-col gap-3">
                  {c.scriptBeats.map((b) => (
                    <li key={b.sec} className="grid grid-cols-[48px_1fr] gap-3">
                      <span className="font-[family-name:var(--font-ls-mono)] text-xs text-[color-mix(in_oklab,var(--brand),white_45%)] tabular-nums">{b.sec}s</span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm leading-snug">{b.action}</span>
                        <span className="text-[13px] leading-snug text-white/55 italic">„{b.voiceover}”</span>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="text-sm">
                  <span className={eyebrow}>CTA · </span>
                  {c.cta}
                </p>
                <VoiceButton concept={c} campaignId={campaignId} />
                <div className="flex justify-end">
                  <AiBadge label={c.aiLabel} />
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
