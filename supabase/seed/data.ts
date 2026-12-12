/**
 * Seed data (owner: P1) — STRUCTURE ONLY, fill at 10:45.
 * 2 agencies (fixed ids) + 40 fictional creators in 6 niches + overlap matrix + 2 demo campaigns.
 * Unique reach model (shared with P3): uniqueReach = Σ followers − Σ_pairs overlap × min(f_a, f_b)
 */
import type { AgencyTenant, CreatorProfile, Campaign } from "@/types/schema";

export const AGENCY_IDS = {
  wave: "11111111-1111-4111-8111-111111111111",
  nova: "22222222-2222-4222-8222-222222222222",
} as const;

export const DEMO_CAMPAIGN_IDS = {
  voltz: "d0000000-0000-4000-8000-000000000001", // Gen-Z energy drink, 15.000 €
  lumina: "d0000000-0000-4000-8000-000000000002", // Lumina Skin, beauty
} as const;

export const SEED_AGENCIES: AgencyTenant[] = []; // TODO
export const SEED_CREATORS: CreatorProfile[] = []; // TODO 40 creators, ids c0000000-0000-4000-8000-0000000000NN
export const SEED_OVERLAPS: { agencyId: string; a: string; b: string; overlapPct: number }[] = []; // TODO
export const SEED_CAMPAIGNS: Campaign[] = []; // TODO
