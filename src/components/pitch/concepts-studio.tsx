"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Pause, Play, Smartphone, Volume2 } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type Niche, type TikTokConcept } from "@/types/schema";
import { getStoryboardFrameSrc } from "./pitch-fallback-data";

gsap.registerPlugin(useGSAP);

type ConceptWithImage = TikTokConcept & { imageUrl?: string };

interface ConceptsStudioProps {
  campaignId?: string;
  brandName?: string;
  pitchSlug?: string | null;
  creators: CampaignCreator[];
  accentColor: string;
}

const WAVEFORM_BARS = [0.45, 0.9, 0.65, 1.0, 0.55, 0.85, 0.7, 0.95, 0.5, 0.8, 0.6, 0.4];

function isRealElevenLabsUrl(url: string): boolean {
  return Boolean(url) && (/\.mp3(\?|$)/i.test(url) || /elevenlabs|voiceover/i.test(url));
}

export function ConceptsStudio({
  campaignId,
  brandName,
  pitchSlug,
  creators,
  accentColor,
}: ConceptsStudioProps) {
  const firstPerCreator: {
    concept: ConceptWithImage;
    creatorHandle: string;
    creatorName: string;
    creatorNiche?: Niche;
  }[] = [];
  const overflowConcepts: typeof firstPerCreator = [];
  for (const cc of creators) {
    cc.concepts.forEach((concept, idx) => {
      const entry = {
        concept,
        creatorHandle: cc.creator?.handle ?? "@creator",
        creatorName: cc.creator?.fullName ?? "Creator",
        creatorNiche: cc.creator?.niche,
      };
      if (idx === 0) {
        firstPerCreator.push(entry);
      } else {
        overflowConcepts.push(entry);
      }
    });
  }
  const concepts = [...firstPerCreator, ...overflowConcepts];

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>("");
  const [generatedImages, setGeneratedImages] = useState<Record<string, string>>({});
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>({});
  const [loadedAiUrls, setLoadedAiUrls] = useState<Record<string, boolean>>({});
  const requestedImageIdsRef = useRef<Set<string>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const phoneRef = useRef<HTMLDivElement>(null);

  const safeIdx = Math.min(selectedIdx, Math.max(0, concepts.length - 1));
  const activeItem = concepts[safeIdx];
  const isPlaying = activeItem ? playingId === activeItem.concept.id : false;

  const activeConceptId = activeItem?.concept.id ?? "";
  const activeConceptImageUrl = activeItem?.concept.imageUrl;
  const activeConceptCreatorId = activeItem?.concept.creatorId ?? "";
  const activeConceptTitle = activeItem?.concept.title ?? "";
  const activeConceptHook = activeItem?.concept.hook0to3s ?? "";
  const activeConceptAction = activeItem?.concept.scriptBeats[0]?.action ?? "";
  const activeCreatorNiche = activeItem?.creatorNiche;

  useEffect(() => {
    if (!activeConceptId || activeConceptImageUrl) return;
    const requestedIds = requestedImageIdsRef.current;
    if (requestedIds.has(activeConceptId)) return;

    requestedIds.add(activeConceptId);
    const controller = new AbortController();
    let completed = false;

    const generateConceptFrame = async () => {
      await Promise.resolve();
      if (controller.signal.aborted) return;
      setGeneratingIds((prev) => ({ ...prev, [activeConceptId]: true }));
      try {
        const res = await fetch("/api/concept-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            conceptId: activeConceptId,
            campaignId,
            creatorId: activeConceptCreatorId,
            brandName,
            title: activeConceptTitle,
            hook: activeConceptHook,
            action: activeConceptAction,
            niche: activeCreatorNiche,
          }),
        });
        completed = true;
        if (!res.ok) return;
        const data = (await res.json()) as { imageUrl?: string };
        if (data.imageUrl && !controller.signal.aborted) {
          const url = data.imageUrl;
          setGeneratedImages((prev) => ({ ...prev, [activeConceptId]: url }));
        }
      } catch {
        // Silently keep fallback storyboard photo if /api/concept-image is unavailable
      } finally {
        if (!controller.signal.aborted) {
          setGeneratingIds((prev) => ({ ...prev, [activeConceptId]: false }));
        }
      }
    };

    void generateConceptFrame();
    return () => {
      controller.abort();
      if (!completed) {
        requestedIds.delete(activeConceptId);
      }
      setGeneratingIds((prev) => ({ ...prev, [activeConceptId]: false }));
    };
  }, [
    activeConceptId,
    activeConceptImageUrl,
    activeConceptCreatorId,
    activeConceptTitle,
    activeConceptHook,
    activeConceptAction,
    activeCreatorNiche,
    campaignId,
    brandName,
  ]);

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

  useGSAP(
    () => {
      if (!isPlaying) return;
      gsap.fromTo(
        "[data-waveform-bar]",
        { scaleY: 0.3 },
        {
          scaleY: 1,
          duration: 0.38,
          stagger: { each: 0.05, from: "center", repeat: -1, yoyo: true },
          ease: "sine.inOut",
        },
      );
    },
    { scope: phoneRef, dependencies: [isPlaying], revertOnUpdate: true },
  );

  const stopPlayback = () => {
    audioRef.current?.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingId(null);
    setAudioStatus("");
  };

  const playAudioUrl = async (url: string): Promise<boolean> => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => {
      setPlayingId(null);
      setAudioStatus("");
    };
    audio.onerror = () => {
      setPlayingId(null);
      setAudioStatus("");
    };
    await audio.play();
    setAudioStatus(isRealElevenLabsUrl(url) ? "ElevenLabs Audio" : "Preview audio");
    return true;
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
        await playAudioUrl(concept.audioUrl);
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
          await playAudioUrl(data.audioUrl);
          return;
        }
      }
    } catch {
      // Fallback transparently to browser speech synthesis
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(fullLine);
      utter.lang = "ro-RO";
      utter.rate = 1.05;
      utter.onend = () => {
        setPlayingId(null);
        setAudioStatus("");
      };
      utter.onerror = () => {
        setPlayingId(null);
        setAudioStatus("");
      };
      setAudioStatus("Preview vocal local");
      window.speechSynthesis.speak(utter);
    } else {
      setAudioStatus("Preview indisponibil pe acest dispozitiv");
      setPlayingId(null);
    }
  };

  if (!activeItem) return null;

  const { concept, creatorHandle, creatorName, creatorNiche } = activeItem;
  const activeBeat = concept.scriptBeats[activeBeatIdx] ?? concept.scriptBeats[0];
  const brandContext = `${pitchSlug ?? ""} ${brandName ?? ""}`;
  const fallbackSrc = getStoryboardFrameSrc(creatorNiche, safeIdx, brandContext);
  const aiImageUrl = concept.imageUrl || generatedImages[concept.id] || null;
  const isGeneratingImage = !aiImageUrl && Boolean(generatingIds[concept.id]);
  const isAiImageLoaded = Boolean(aiImageUrl && loadedAiUrls[aiImageUrl]);
  const beatZoom = 1.02 + activeBeatIdx * 0.06;

  return (
    <section
      id="concepts-studio"
      data-reveal
      className="border-b border-white/[0.08] bg-black py-20 text-white print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div>
            <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Concepte video per creator
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Scenarii adaptate stilului fiecărui creator, cu preview audio.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="font-mono text-xs uppercase tracking-[0.04em] text-white/50">
              Storyboard AI ……… (05)
            </span>
            <span className="rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-xs text-white/55">
              {AI_LABEL}
            </span>
          </div>
        </div>

        {/* Clean Studio Noir Pill Concept Switcher */}
        <div className="flex flex-wrap gap-2 pb-6">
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
                className={`min-h-[40px] rounded-full px-4 py-2 font-mono text-xs transition-colors ${
                  selected
                    ? "bg-white font-medium text-black"
                    : "bg-[#15161C] text-white/65 hover:bg-white hover:text-black"
                }`}
              >
                {item.creatorHandle}
              </button>
            );
          })}
        </div>

        {/* 2-Column Studio Noir Script Card + 9:16 Phone Storyboard */}
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="rounded-[28px] border border-white/[0.07] bg-[#0B0C10] p-7 lg:col-span-7">
            <span className="font-mono text-xs font-medium" style={{ color: accentColor }}>
              {creatorName} • {creatorHandle}
            </span>

            <h3 className="mt-2 text-2xl font-medium leading-tight tracking-[-0.03em] text-white sm:text-3xl">
              {concept.title}
            </h3>

            <blockquote
              className="mt-4 border-l-2 pl-4 text-base italic text-white/85"
              style={{ borderColor: accentColor }}
            >
              „{concept.hook0to3s}”
            </blockquote>

            <div className="mt-6 space-y-2">
              {concept.scriptBeats.map((beat, idx) => {
                const isActiveBeat = idx === activeBeatIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveBeatIdx(idx)}
                    style={
                      isActiveBeat
                        ? { borderColor: accentColor, borderWidth: "1px" }
                        : undefined
                    }
                    className={`grid w-full grid-cols-12 gap-3 rounded-[20px] border border-white/[0.06] px-4 py-3 text-left text-sm transition-colors ${
                      isActiveBeat ? "bg-[#15161C]" : "bg-black/40 hover:bg-[#15161C]/70"
                    }`}
                  >
                    <span className="col-span-2 font-mono text-xs font-medium tabular-nums text-white/50">
                      {beat.sec}
                    </span>
                    <div className="col-span-10 text-white/65">
                      <strong className="font-medium text-white">{beat.action}</strong> —{" "}
                      {beat.voiceover}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
              <button
                type="button"
                onClick={() => handlePlayVoiceover(concept)}
                style={isPlaying ? { backgroundColor: accentColor, color: "#FFFFFF" } : undefined}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.04em] transition-opacity print:hidden ${
                  isPlaying
                    ? "text-white"
                    : "bg-white text-black hover:opacity-90"
                }`}
              >
                {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {isPlaying ? "Oprește Voiceover" : "Ascultă Voiceover Preview"}
              </button>

              {audioStatus && isPlaying ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/75">
                  <Volume2 className="size-3.5" style={{ color: accentColor }} />
                  {audioStatus}
                </span>
              ) : (
                <span className="font-mono text-xs text-white/50">CTA: {concept.cta}</span>
              )}
            </div>
          </div>

          {/* Right: 9:16 Vertical Cinema Mobile Storyboard */}
          <div className="flex justify-center lg:col-span-5">
            <div
              ref={phoneRef}
              className="relative aspect-[9/16] w-full max-w-[290px] overflow-hidden rounded-[32px] border-[5px] border-white/15 bg-[#0B0C10] text-white shadow-2xl"
            >
              <Image
                src={fallbackSrc}
                alt={`Cadru storyboard 9:16 pentru ${concept.title}`}
                fill
                sizes="290px"
                className="object-cover transition-transform duration-700 ease-out"
                style={{ transform: `scale(${beatZoom})` }}
              />

              {aiImageUrl && (
                <Image
                  key={aiImageUrl}
                  src={aiImageUrl}
                  alt={`Cadru AI generat pentru ${concept.title}`}
                  fill
                  unoptimized
                  sizes="290px"
                  onLoad={() =>
                    setLoadedAiUrls((prev) => ({ ...prev, [aiImageUrl]: true }))
                  }
                  onError={() =>
                    setGeneratedImages((prev) => {
                      const next = { ...prev };
                      delete next[concept.id];
                      return next;
                    })
                  }
                  className={`object-cover transition-all duration-700 ease-out ${
                    isAiImageLoaded ? "opacity-100" : "opacity-0"
                  }`}
                  style={{ transform: `scale(${beatZoom})` }}
                />
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/85 via-transparent to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent"
              />

              <div className="relative z-10 flex h-full flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-white/70">
                      <Smartphone className="size-3.5" />
                      9:16
                    </span>
                    <span className="rounded-full border border-[#16A34A]/35 bg-[#16A34A]/20 px-2.5 py-0.5 font-mono text-xs font-medium text-[#4ADE80] backdrop-blur-md">
                      #ad OK
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-xs text-white/75">
                    <span>{creatorHandle}</span>
                    <span>#parteneriat</span>
                  </div>
                  {(isGeneratingImage || aiImageUrl) && (
                    <div className="mt-2.5 flex justify-start">
                      {isGeneratingImage ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-1 font-mono text-xs text-white/85 backdrop-blur-md">
                          <span
                            className="size-1.5 animate-pulse rounded-full"
                            style={{ backgroundColor: accentColor }}
                          />
                          Se generează cadrul…
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-white/15 bg-black/75 px-3 py-1 font-mono text-xs text-white/80 backdrop-blur-md">
                          {AI_LABEL}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  {isPlaying && (
                    <div
                      aria-label="Waveform audio activ"
                      className="mb-3 flex h-6 items-end gap-1 rounded-full border border-white/15 bg-black/75 px-3 py-1.5 backdrop-blur-md"
                    >
                      {WAVEFORM_BARS.map((heightRatio, idx) => (
                        <span
                          key={idx}
                          data-waveform-bar
                          className="w-1 flex-1 origin-bottom rounded-full"
                          style={{
                            height: `${Math.round(heightRatio * 100)}%`,
                            backgroundColor: idx % 3 === 0 ? "#FFFFFF" : accentColor,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <span
                    className="font-mono text-xs uppercase tracking-[0.04em]"
                    style={{ color: accentColor }}
                  >
                    Cadru activ • {activeBeat?.sec ?? "0-3s"}
                  </span>
                  <h4 className="mt-1 text-xl font-medium leading-tight tracking-[-0.02em] text-white">
                    {activeBeat?.action}
                  </h4>

                  <div className="mt-3 border-t border-white/15 pt-2.5">
                    <p className="text-xs leading-snug text-white/85">
                      „{activeBeat?.voiceover}”
                    </p>
                  </div>

                  <div className="mt-1 flex gap-1.5">
                    {concept.scriptBeats.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Beat ${i + 1}`}
                        onClick={() => setActiveBeatIdx(i)}
                        className="flex min-h-[40px] flex-1 items-center"
                      >
                        <span
                          className="block h-1.5 w-full rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              i === activeBeatIdx ? accentColor : "rgba(255,255,255,0.28)",
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
