"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Smartphone, Sparkles, Volume2 } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type TikTokConcept } from "@/types/schema";

interface ConceptsStudioProps {
  creators: CampaignCreator[];
  accentColor: string;
}

export function ConceptsStudio({ creators, accentColor }: ConceptsStudioProps) {
  const concepts: { concept: TikTokConcept; creatorHandle: string; creatorName: string }[] = [];
  for (const cc of creators) {
    for (const concept of cc.concepts) {
      concepts.push({
        concept,
        creatorHandle: cc.creator?.handle ?? "@creator",
        creatorName: cc.creator?.fullName ?? "Creator",
      });
    }
  }

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const safeIdx = Math.min(selectedIdx, Math.max(0, concepts.length - 1));
  const activeItem = concepts[safeIdx];

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Step through storyboard beats smoothly while playing audio preview
  useEffect(() => {
    if (!playingId || !activeItem) return;
    const totalBeats = Math.max(1, activeItem.concept.scriptBeats.length);
    const id = window.setInterval(() => {
      setActiveBeatIdx((prev) => (prev + 1) % totalBeats);
    }, 3200);
    return () => window.clearInterval(id);
  }, [playingId, activeItem]);

  const stopPlayback = () => {
    audioRef.current?.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingId(null);
  };

  const handlePlayVoiceover = async (concept: TikTokConcept) => {
    if (playingId === concept.id) {
      stopPlayback();
      return;
    }

    stopPlayback();
    setPlayingId(concept.id);
    setActiveBeatIdx(0);
    setAudioStatus("Se generează preview audio...");

    const fullLine = `${concept.hook0to3s} ${concept.scriptBeats.map((b) => b.voiceover).join(" ")}`;

    try {
      if (concept.audioUrl) {
        const audio = new Audio(concept.audioUrl);
        audioRef.current = audio;
        audio.onended = () => setPlayingId(null);
        await audio.play();
        setAudioStatus("ElevenLabs Audio Cached");
        return;
      }

      const res = await fetch("/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptId: concept.id, text: fullLine }),
      });

      if (res.ok) {
        const data = (await res.json()) as { audioUrl?: string };
        if (data.audioUrl) {
          const audio = new Audio(data.audioUrl);
          audioRef.current = audio;
          audio.onended = () => setPlayingId(null);
          await audio.play();
          setAudioStatus("ElevenLabs Studio Preview");
          return;
        }
      }
    } catch {
      // Fallback transparently to browser voice synthesis when /api/voiceover isn't mounted yet
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(fullLine);
      utter.lang = "ro-RO";
      utter.rate = 1.05;
      utter.onend = () => setPlayingId(null);
      utter.onerror = () => setPlayingId(null);
      setAudioStatus("Preview vocal local (până la conectarea ElevenLabs)");
      window.speechSynthesis.speak(utter);
    } else {
      setAudioStatus("Preview indisponibil pe acest dispozitiv");
      setPlayingId(null);
    }
  };

  if (!activeItem) return null;

  const { concept, creatorHandle, creatorName } = activeItem;
  const isPlaying = playingId === concept.id;
  const activeBeat = concept.scriptBeats[activeBeatIdx] ?? concept.scriptBeats[0];

  return (
    <section className="border-b border-[#E4E4E7] bg-[#F8F7F4] py-14 text-[#09090B]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Concepte creative + Storyboard 9:16 + Audio
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Scenarii TikTok / Reels &amp; Voiceover Preview
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 font-mono text-[11px] text-[#52525B]">
            <Sparkles className="size-3.5 text-[#D4A36A]" />
            {AI_LABEL}
          </span>
        </div>

        {/* Concept selector pills */}
        <div className="mt-6 flex flex-wrap gap-2">
          {concepts.slice(0, 4).map((item, idx) => {
            const selected = idx === safeIdx;
            return (
              <button
                key={item.concept.id}
                type="button"
                onClick={() => {
                  stopPlayback();
                  setSelectedIdx(idx);
                  setActiveBeatIdx(0);
                }}
                style={selected ? { borderColor: accentColor, color: accentColor } : undefined}
                className={`rounded-lg border px-3.5 py-2 text-left text-xs transition-all ${
                  selected
                    ? "bg-white font-semibold shadow-sm"
                    : "border-[#E4E4E7] bg-white/60 text-[#52525B] hover:bg-white"
                }`}
              >
                <span className="font-mono">{item.creatorHandle}</span>
                <span className="mx-1.5 text-[#CBD5E1]">·</span>
                <span>{item.concept.title}</span>
              </button>
            );
          })}
        </div>

        {/* 2-Column Script Detail + Interactive 9:16 Phone Storyboard */}
        <div className="mt-6 grid items-center gap-8 lg:grid-cols-12">
          <article className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-[0_2px_4px_rgba(43,38,32,0.05),0_14px_24px_-10px_rgba(43,38,32,0.12)] lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold" style={{ color: accentColor }}>
                  {creatorName} ({creatorHandle})
                </span>
                <span className="rounded-full border border-[#E4E4E7] bg-[#F8F7F4] px-2.5 py-0.5 font-mono text-[10px] text-[#71717A]">
                  {concept.aiLabel}
                </span>
              </div>

              <h3 className="mt-2 font-sans text-xl font-semibold leading-snug">
                {concept.title}
              </h3>

              <div className="mt-3 rounded-lg border border-[#E4E4E7] bg-[#F8F7F4] p-3.5 text-sm italic text-[#09090B]">
                Hook 0–3s: „{concept.hook0to3s}”
              </div>

              <div className="mt-4 space-y-2.5">
                {concept.scriptBeats.map((beat, idx) => {
                  const isActiveBeat = idx === activeBeatIdx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveBeatIdx(idx)}
                      style={isActiveBeat ? { borderColor: accentColor } : undefined}
                      className={`grid w-full grid-cols-12 gap-2 rounded-lg border p-3 text-left text-xs transition-colors ${
                        isActiveBeat ? "bg-[#F8F7F4]" : "border-transparent hover:bg-[#F8F7F4]/70"
                      }`}
                    >
                      <span className="col-span-2 font-mono font-semibold tabular-nums text-[#71717A]">
                        {beat.sec}
                      </span>
                      <div className="col-span-10 text-[#52525B]">
                        <strong className="text-[#09090B]">{beat.action}</strong> — {beat.voiceover}
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 font-mono text-xs text-[#71717A]">
                CTA: <span className="text-[#09090B]">{concept.cta}</span>
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4">
              <button
                type="button"
                onClick={() => handlePlayVoiceover(concept)}
                style={isPlaying ? { backgroundColor: accentColor, color: "#FFFFFF" } : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                  isPlaying
                    ? "border-transparent"
                    : "border-[#E4E4E7] bg-[#F8F7F4] text-[#09090B] hover:bg-[#F1F5F9]"
                }`}
              >
                {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {isPlaying ? "Oprește Voiceover" : "Ascultă Voiceover Preview"}
              </button>

              {audioStatus && isPlaying && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#52525B]">
                  <Volume2 className="size-3.5" style={{ color: accentColor }} />
                  {audioStatus}
                </span>
              )}
            </div>
          </article>

          {/* Right: 9:16 Vertical Mobile Storyboard Simulator */}
          <div className="flex justify-center lg:col-span-5">
            <div className="relative w-full max-w-[270px] overflow-hidden rounded-[28px] border-[6px] border-[#09090B] bg-[#070B14] p-4 text-[#F4EFE6] shadow-[0_20px_35px_-12px_rgba(7,11,20,0.45)]">
              <div className="flex items-center justify-between border-b border-[#F4EFE6]/15 pb-2.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#C6A87D]">
                  <Smartphone className="size-3" />
                  STORYBOARD 9:16
                </span>
                <span className="rounded-full border border-[#BBF7D0]/40 bg-[#16A34A]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#86EFAC]">
                  #ad · ANPC OK
                </span>
              </div>

              <div className="flex min-h-[290px] flex-col justify-between py-5">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#C6A87D]">
                    Cadru activ · {activeBeat?.sec ?? "0-3s"}
                  </span>
                  <h4 className="mt-2 font-serif text-2xl font-medium leading-tight text-[#F4EFE6]">
                    {activeBeat?.action}
                  </h4>
                </div>

                <div className="rounded-xl border border-[#F4EFE6]/15 bg-[#0D1322]/90 p-3.5">
                  <div className="font-mono text-[10px] uppercase text-[#9BA3B4]">
                    Subtitrare &amp; Voce ({creatorHandle})
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[#F4EFE6]">
                    „{activeBeat?.voiceover}”
                  </p>
                </div>
              </div>

              {/* Beat progress dots */}
              <div className="grid grid-cols-3 gap-1.5 pt-2">
                {concept.scriptBeats.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Beat ${i + 1}`}
                    onClick={() => setActiveBeatIdx(i)}
                    className="h-1.5 rounded-full transition-colors"
                    style={{
                      backgroundColor: i === activeBeatIdx ? accentColor : "rgba(244,239,230,0.2)",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
