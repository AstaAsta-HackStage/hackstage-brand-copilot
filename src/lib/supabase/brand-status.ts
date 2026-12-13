/**
 * campaign_creators.brand_status arrives with migration 20261213020000 (owner: P2). Until someone applies it,
 * a filter on it fails with Postgres "undefined column" (42703) and a write with PostgREST's "column not in
 * the schema cache" (PGRST204); the routes then fall back to deciding on the whole campaign.
 */
export const isMissingBrandStatus = (error: { code?: string } | null) =>
  error?.code === "42703" || error?.code === "PGRST204";
