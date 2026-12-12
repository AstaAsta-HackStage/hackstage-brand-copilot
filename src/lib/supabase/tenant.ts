/** Multi-tenant helpers (white-label). Every query on tenant tables goes through agency_id. */
export const DEMO_AGENCIES = {
  "wave-talent-lab": "11111111-1111-4111-8111-111111111111",
  "nova-records": "22222222-2222-4222-8222-222222222222",
} as const;

export const DEFAULT_AGENCY_ID = DEMO_AGENCIES["wave-talent-lab"];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts a uuid or a demo slug; falls back to Wave Talent Lab. */
export function resolveAgencyId(input?: string | null): string {
  if (!input) return DEFAULT_AGENCY_ID;
  if (UUID_RE.test(input)) return input;
  return DEMO_AGENCIES[input as keyof typeof DEMO_AGENCIES] ?? DEFAULT_AGENCY_ID;
}
