"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Sparkles, Volume2 } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type TikTokConcept } from "@/types/schema";

interface ConceptsStudioProps {
  creators: CampaignCreator[];
  accentColor: string;
}

export function ConceptsStudio({ creators, accentColor }: ConceptsStudioProps) {
  const concepts: { concept: TikTokConcept; creatorHandle: string }[] = [];
  for (const cc of creators) {
    for (const concept of cc.concepts) {
      concepts.push({ concept, creatorHandle: cc.creator?.handle ?? "@creator" });
    }
  }

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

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
      setAudioStatus("Preview vocal local (fallback până la conectarea ElevenLabs)");
      window.speechSynthesis.speak(utter);
    } else {
      setAudioStatus("Preview indisponibil pe acest dispozitiv");
      setPlayingId(null);
    }
  };

  if (concepts.length === 0) return null;

  return (
    <section className="border-b border-[#E4E4E7] bg-white py-14 text-[#09090B]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              Concepte creative croite pe stilul fiecărui creator
            </p>
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
              Scenarii TikTok / Reels + Voiceover Preview
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F8F7F4] px-3 py-1 font-mono text-[11px] text-[#52525B]">
            <Sparkles className="size-3.5 text-[#D4A36A]" />
            {AI_LABEL}
          </span>
        </div>

        {audioStatus && playingId && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#F8F7F4] px-3 py-1.5 font-mono text-xs text-[#52525B]">
            <Volume2 className="size-3.5" style={{ color: accentColor }} />
            <span>{audioStatus}</span>
          </div>
        )}

        <div className="mt-7 grid gap-5 lg:grid-cols-2">
          {concepts.slice(0, 4).map(({ concept, creatorHandle }) => {
            const isPlaying = playingId === concept.id;
            return (
              <article
                key={concept.id}
                className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-[#F8F7F4] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold" style={{ color: accentColor }}>
                      {creatorHandle}
                    </span>
                    <span className="rounded-full border border-[#E4E4E7] bg-white px-2.5 py-0.5 font-mono text-[10px] text-[#71717A]">
                      {concept.aiLabel}
                    </span>
                  </div>

                  <h3 className="mt-2 font-sans text-lg font-semibold leading-snug">
                    {concept.title}
                  </h3>
                  <p className="mt-2 rounded-lg border border-[#E4E4E7] bg-white p-3 text-sm italic text-[#09090B]">
                    „{concept.hook0to3s}”
                  </p>

                  <div className="mt-3 space-y-2">
                    {concept.scriptBeats.map((beat, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                        <span className="col-span-2 font-mono font-semibold tabular-nums text-[#71717A]">
                          {beat.sec}
                        </span>
                        <div className="col-span-10 text-[#52525B]">
                          <strong className="text-[#09090B]">{beat.action}</strong> — {beat.voiceover}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4E4E7] pt-3.5">
                  <button
                    type="button"
                    onClick={() => handlePlayVoiceover(concept)}
                    style={isPlaying ? { backgroundColor: accentColor, color: "#FFFFFF" } : undefined}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                      isPlaying
                        ? "border-transparent"
                        : "border-[#E4E4E7] bg-white text-[#09090B] hover:bg-[#F1F5F9]"
                    }`}
                  >
                    {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    {isPlaying ? "Oprește preview" : "Ascultă Voiceover Preview"}
                  </button>
                  <span className="font-mono text-[11px] text-[#71717A]">CTA inclus</span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
