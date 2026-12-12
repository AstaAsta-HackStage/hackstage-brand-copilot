"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Smartphone, Volume2 } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type TikTokConcept } from "@/types/schema";

interface ConceptsStudioProps {
  campaignId?: string;
  creators: CampaignCreator[];
  accentColor: string;
}

export function ConceptsStudio({ campaignId, creators, accentColor }: ConceptsStudioProps) {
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
    setAudioStatus("Se pregătește preview-ul vocal...");

    const fullLine = `${concept.hook0to3s} ${concept.scriptBeats.map((b) => b.voiceover).join(" ")}`;

    try {
      if (concept.audioUrl) {
        const audio = new Audio(concept.audioUrl);
        audioRef.current = audio;
        audio.onended = () => setPlayingId(null);
        await audio.play();
        setAudioStatus("ElevenLabs Audio");
        return;
      }

      const res = await fetch("/api/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conceptId: concept.id,
          text: fullLine,
          campaignId,
          creatorId: concept.creatorId,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { audioUrl?: string };
        if (data.audioUrl) {
          const audio = new Audio(data.audioUrl);
          audioRef.current = audio;
          audio.onended = () => setPlayingId(null);
          await audio.play();
          setAudioStatus("ElevenLabs Audio");
          return;
        }
      }
    } catch {
      // Fallback transparently to browser speech synthesis while /api/voiceover is being built
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(fullLine);
      utter.lang = "ro-RO";
      utter.rate = 1.05;
      utter.onend = () => setPlayingId(null);
      utter.onerror = () => setPlayingId(null);
      setAudioStatus("Preview vocal local");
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
    <section
      id="concepts-studio"
      data-reveal
      className="border-b border-[#E4E4E7] bg-[#F8F7F4] py-14 text-[#09090B] print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-6">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
              Idei de filmare și preview vocal per creator
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Fiecare creator primește direcția de scenariu potrivită stilului său — apasă pe secvențe sau ascultă ritmul de livrare.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#71717A]">{AI_LABEL}</span>
        </div>

        {/* Clean underline concept switcher — zero card-in-card pills */}
        <div className="flex flex-wrap gap-6 border-b border-[#E4E4E7]">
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
                style={selected ? { borderBottomColor: accentColor } : undefined}
                className={`border-b-2 py-3.5 text-left text-xs transition-colors ${
                  selected
                    ? "font-semibold text-[#09090B]"
                    : "border-transparent text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <span className="font-mono">{item.creatorHandle}</span>
                <span className="mx-1.5 opacity-40">/</span>
                <span>{item.concept.title}</span>
              </button>
            );
          })}
        </div>

        {/* Open 2-column Script Detail + 9:16 Phone Storyboard */}
        <div className="mt-8 grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium" style={{ color: accentColor }}>
                {creatorName} · {creatorHandle}
              </span>
            </div>

            <h3 className="mt-2 font-serif text-2xl font-medium leading-snug sm:text-3xl">
              {concept.title}
            </h3>

            <blockquote className="mt-4 border-l-2 border-[#09090B] pl-4 text-base italic text-[#09090B]">
              „{concept.hook0to3s}”
            </blockquote>

            <div className="mt-6 divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
              {concept.scriptBeats.map((beat, idx) => {
                const isActiveBeat = idx === activeBeatIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveBeatIdx(idx)}
                    style={isActiveBeat ? { borderLeftColor: accentColor, borderLeftWidth: "3px" } : undefined}
                    className={`grid w-full grid-cols-12 gap-3 px-3 py-3.5 text-left text-sm transition-colors ${
                      isActiveBeat ? "bg-white" : "hover:bg-white/60"
                    }`}
                  >
                    <span className="col-span-2 font-mono text-xs font-medium tabular-nums text-[#71717A]">
                      {beat.sec}
                    </span>
                    <div className="col-span-10 text-[#52525B]">
                      <strong className="font-medium text-[#09090B]">{beat.action}</strong> — {beat.voiceover}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => handlePlayVoiceover(concept)}
                style={isPlaying ? { backgroundColor: accentColor, color: "#FFFFFF" } : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-[2px] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.08em] transition-colors print:hidden ${
                  isPlaying
                    ? "text-white"
                    : "bg-[#070B14] text-[#F4EFE6] hover:opacity-90"
                }`}
              >
                {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {isPlaying ? "Oprește Voiceover" : "Ascultă Voiceover Preview"}
              </button>

              {audioStatus && isPlaying ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#52525B]">
                  <Volume2 className="size-3.5" style={{ color: accentColor }} />
                  {audioStatus}
                </span>
              ) : (
                <span className="text-xs text-[#71717A]">CTA: {concept.cta}</span>
              )}
            </div>
          </div>

          {/* Right: 9:16 Vertical Mobile Storyboard Simulator */}
          <div className="flex justify-center lg:col-span-5">
            <div className="relative w-full max-w-[270px] overflow-hidden rounded-[26px] border-[6px] border-[#09090B] bg-[#070B14] p-4 text-[#F4EFE6] shadow-[0_20px_35px_-12px_rgba(7,11,20,0.45)]">
              <div className="flex items-center justify-between border-b border-[#F4EFE6]/15 pb-2.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#C6A87D]">
                  <Smartphone className="size-3" />
                  STORYBOARD 9:16
                </span>
                <span className="font-mono text-[10px] font-medium text-[#86EFAC]">
                  #ad · ANPC OK
                </span>
              </div>

              <div className="flex min-h-[290px] flex-col justify-between py-5">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#C6A87D]">
                    Cadru activ · {activeBeat?.sec ?? "0-3s"}
                  </span>
                  <h4 className="mt-2 font-serif text-2xl font-medium leading-tight text-[#F4EFE6]">
                    {activeBeat?.action}
                  </h4>
                </div>

                <div className="border-t border-[#F4EFE6]/15 pt-3">
                  <div className="font-mono text-[10px] uppercase text-[#9BA3B4]">
                    Voce ({creatorHandle})
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[#F4EFE6]">
                    „{activeBeat?.voiceover}”
                  </p>
                </div>
              </div>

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
