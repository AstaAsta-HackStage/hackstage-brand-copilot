"use client";

import { CheckCircle2 } from "lucide-react";
import { AI_LABEL, type CampaignCreator, type DeliverableItem } from "@/types/schema";

interface DeliveredClipsSectionProps {
  deliverables: DeliverableItem[];
  creators: CampaignCreator[];
  brandName: string;
  campaignSlug?: string | null;
  accentColor?: string;
}

function getClipPosterSrc(videoUrl: string, fallbackPoster: string): string {
  const cleanUrl = videoUrl.split("?")[0];
  if (cleanUrl.startsWith("/demo-samples/") && cleanUrl.endsWith(".mp4")) {
    return `${cleanUrl.slice(0, -4)}.jpg`;
  }
  return fallbackPoster;
}

export function DeliveredClipsSection({
  deliverables,
  creators,
  brandName,
  campaignSlug,
  accentColor = "#2563EB",
}: DeliveredClipsSectionProps) {
  const approvedClips = deliverables.filter((d) => d.status === "brand_approved");
  if (approvedClips.length === 0) return null;

  const key = `${campaignSlug ?? ""} ${brandName}`.toLowerCase();
  const studioPoster = key.includes("lumina")
    ? "/assets/lumina-hero.jpg"
    : key.includes("trotix")
      ? "/assets/trotix-hero.jpg"
      : "/assets/voltz-hero.jpg";

  return (
    <section
      id="delivered-clips"
      data-reveal
      className="border-b border-white/[0.08] bg-black py-20 text-white print:break-inside-avoid print:!opacity-100 print:!transform-none"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
          <div>
            <h2 className="text-[clamp(30px,3.6vw,48px)] font-medium leading-[0.98] tracking-[-0.04em]">
              Clipuri livrate
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Producții finale aprobate de brand și verificate ANPC pentru {brandName}.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="font-mono text-xs uppercase tracking-[0.04em] tabular-nums text-white/50">
              {String(approvedClips.length).padStart(2, "0")} aprobate ……… Live
            </span>
            <span className="rounded-full bg-[#15161C] px-2.5 py-1 font-mono text-xs text-white/60">
              {AI_LABEL}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {approvedClips.map((clip) => {
            const creator = creators.find((c) => c.creatorId === clip.creatorId)?.creator;
            const posterSrc = getClipPosterSrc(clip.videoUrl, studioPoster);

            return (
              <article
                key={clip.id}
                className="flex flex-col justify-between overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0C10] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium tracking-[-0.02em] text-white">
                      {creator?.fullName ?? "Creator"}
                    </h3>
                    <p className="font-mono text-xs text-white/55">
                      {creator?.handle ?? "@creator"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#16A34A]/30 bg-[#16A34A]/15 px-2.5 py-1 font-mono text-xs text-[#4ADE80]">
                      <CheckCircle2 aria-hidden="true" className="size-3.5" />
                      Aprobat
                    </span>
                    <span className="rounded-full border border-white/12 bg-[#15161C] px-2.5 py-1 font-mono text-xs text-white/70">
                      {AI_LABEL}
                    </span>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-black">
                  <video
                    src={clip.videoUrl}
                    poster={posterSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="aspect-[16/10] w-full bg-black object-contain"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 font-mono text-xs text-white/55">
                  <span>Conformitate #ad · 0 concurenți</span>
                  <span style={{ color: accentColor }}>
                    Brief {clip.audit?.briefScore ?? 98}/100
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
