import type { CampaignStatus, Niche, RiskLevel } from "@/types/schema";

/** Shared P4 workspace styling (DESIGN.md · Register 1). */
export const card =
  "rounded-xl border border-[#E4E4E7] bg-white shadow-[0_2px_4px_rgba(43,38,32,0.06),0_14px_24px_-10px_rgba(43,38,32,0.14)]";
export const display = "font-[family-name:var(--font-display)] tracking-[-0.02em]";
export const eyebrow = "font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A]";

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: "Ciornă",
  sent_to_brand: "Trimis la brand",
  approved_by_brand: "Aprobat de brand",
  sent_to_creators: "La creatori",
  completed: "Finalizat",
};

export const STATUS_TONE: Record<CampaignStatus, string> = {
  draft: "bg-[#F4F4F5] text-[#52525B]",
  sent_to_brand: "bg-brand/10 text-brand",
  approved_by_brand: "bg-[#F0FDF4] text-[#16A34A]",
  sent_to_creators: "bg-brand/10 text-brand",
  completed: "bg-[#F0FDF4] text-[#16A34A]",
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
  low: { text: "text-[#16A34A]", pill: "border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]" },
  medium: { text: "text-[#D97706]", pill: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]" },
  high: { text: "text-[#DC2626]", pill: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]" },
};

/** Overlap edge color: green < 10%, amber < 25%, red ≥ 25%. */
export function overlapColor(pct: number) {
  if (pct >= 0.25) return "#DC2626";
  if (pct >= 0.1) return "#D97706";
  return "#16A34A";
}

export const initials = (handle: string) =>
  handle
    .replace(/^@/, "")
    .split(/[._]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** Keep the Role Switcher's ?agency= param on internal links. */
export const withAgency = (path: string, agencySlug?: string) =>
  agencySlug ? `${path}?agency=${encodeURIComponent(agencySlug)}` : path;
