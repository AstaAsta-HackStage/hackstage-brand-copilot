import { getCreator } from "@/lib/mock-data";
import type { CampaignStatus, Niche, RiskLevel } from "@/types/schema";

/** Shared P4 workspace styling (DESIGN.md v2 · Studio Noir). */
export const card =
  "rounded-[28px] border border-white/[0.07] bg-[#0B0C10]";
export const display = "font-[family-name:var(--font-display)] tracking-[-0.02em]";
export const eyebrow = "font-[family-name:var(--font-ls-mono)] text-[11px] uppercase tracking-[0.04em] text-white/50";

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: "Ciornă",
  sent_to_brand: "Trimis la brand",
  approved_by_brand: "Aprobat de brand",
  sent_to_creators: "La creatori",
  completed: "Finalizat",
};

export const STATUS_TONE: Record<CampaignStatus, string> = {
  draft: "bg-white/[0.08] text-white/70",
  sent_to_brand: "bg-brand/25 text-white",
  approved_by_brand: "bg-[#16A34A]/15 text-[#4ADE80]",
  sent_to_creators: "bg-brand/25 text-white",
  completed: "bg-[#16A34A]/15 text-[#4ADE80]",
};

export const NICHE_LABEL: Record<Niche, string> = {
  music: "Muzică",
  comedy: "Comedie",
  gaming_tech: "Gaming & Tech",
  fitness_sports: "Fitness",
  beauty_lifestyle: "Beauty",
  food_street: "Street food",
};

export const RISK_LABEL: Record<RiskLevel, string> = { low: "Risc scăzut", medium: "Risc mediu", high: "Risc ridicat" };

export const RISK_TONE: Record<RiskLevel, { text: string; pill: string }> = {
  low: { text: "text-[#4ADE80]", pill: "border-[#16A34A]/30 bg-[#16A34A]/15 text-[#4ADE80]" },
  medium: { text: "text-[#FBBF24]", pill: "border-[#D97706]/30 bg-[#D97706]/15 text-[#FBBF24]" },
  high: { text: "text-[#F87171]", pill: "border-[#DC2626]/30 bg-[#DC2626]/15 text-[#F87171]" },
};

/** Overlap edge color: green < 10%, amber < 25%, red ≥ 25%. */
export function overlapColor(pct: number) {
  if (pct >= 0.25) return "#F87171";
  if (pct >= 0.1) return "#FBBF24";
  return "#4ADE80";
}

export const initials = (handle: string) =>
  handle
    .replace(/^@/, "")
    .split(/[._]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** A creator's initials from their real name ("Cosmin Stan" → "CS"); the handle only when the name is unknown. */
export const creatorInitials = (creatorId: string, handle: string) => {
  const name = getCreator(creatorId)?.fullName.trim();
  if (!name) return initials(handle);
  const parts = name.split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
};

/** Keep the Role Switcher's ?agency= param on internal links. */
export const withAgency = (path: string, agencySlug?: string) =>
  agencySlug ? `${path}?agency=${encodeURIComponent(agencySlug)}` : path;
