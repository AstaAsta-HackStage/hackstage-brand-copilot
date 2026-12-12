/**
 * Idempotent seed (owner: P1).
 *
 *   npm run db:seed:dry        validate only — no network, no DB. Exit 1 on any failed invariant.
 *   npm run db:seed            validate → upsert → embed → verify (needs .env.local, see below)
 *   npm run db:seed -- --reembed   also re-embed creators that already have an embedding
 *   npm run db:seed -- --prune     also call rpc('reset_demo') — the ONE reset path (same as the topbar's
 *                                  Reset Demo): deletes non-seed campaigns of the demo agencies and non-seed
 *                                  rows on the 2 demo campaigns, then restores the seeded rows
 *   npm run db:seed -- --prune --dry-run   read-only: list what reset_demo() would delete / reset
 *
 * reset_demo() v4 lives in supabase/migrations/20261212190000_reset_demo_v4.sql, GENERATED from this
 * seed data by ./seed/reset-sql.ts; the dry run fails if that file is out of date.
 *
 * Order: agencies → creators → creator_overlaps → campaigns → campaign_creators → deliverables,
 * all `upsert … on conflict (primary key)`, so re-running is always safe. Creator embeddings
 * (gemini-embedding-001, 768 dims, RETRIEVAL_DOCUMENT, L2-normalised) are written only where
 * `embedding is null` or the embedded text changed; skipped with a warning without GEMINI_API_KEY.
 *
 * Env (.env.local): NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY (optional).
 * Data lives in ./seed/data.ts, the invariants in ./seed/invariants.ts.
 */
import { config as loadEnv } from "dotenv";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreatorProfile } from "@/types/schema";
import {
  CREATOR_SELECT,
  toAgencyTenant,
  toCampaign,
  toCampaignCreator,
  toCreatorProfile,
  toDeliverableItem,
  type AgencyRow,
  type CampaignCreatorRow,
  type CampaignRow,
  type CreatorOverlapRow,
  type CreatorRow,
  type DeliverableRow,
} from "@/lib/supabase/mappers";
import {
  AGENCY_IDS,
  DEMO_CAMPAIGN_IDS,
  SEED_AGENCIES,
  SEED_CAMPAIGNS,
  SEED_CAMPAIGN_CREATORS,
  SEED_CREATORS,
  SEED_DELIVERABLES,
  SEED_OVERLAPS,
  SEED_OVERLAPS_DETAILED,
} from "./seed/data";
import { Report, checkDemoStory, runInvariants, type SeedData } from "./seed/invariants";
import { pairKey } from "./seed/reach";
import { RESET_MIGRATION_FILE, resetMigrationIsCurrent } from "./seed/reset-sql";
import {
  EMBEDDING_DIMS,
  EMBEDDING_MODEL,
  creatorEmbeddingText,
  l2Normalize,
  parseVectorLiteral,
  toAgencyRow,
  toCampaignCreatorRow,
  toCampaignRow,
  toCreatorRow,
  toDeliverableRow,
  toOverlapRow,
  toVectorLiteral,
} from "./seed/rows";

/* ================================================================== */
/* CLI                                                                */
/* ================================================================== */
const KNOWN_FLAGS = ["--dry-run", "--reembed", "--prune", "--help", "-h"];
const argv = process.argv.slice(2);
const flags = {
  dryRun: argv.includes("--dry-run"),
  reembed: argv.includes("--reembed"),
  prune: argv.includes("--prune"),
  help: argv.includes("--help") || argv.includes("-h"),
};

const DATA: SeedData = {
  agencies: SEED_AGENCIES,
  creators: SEED_CREATORS,
  overlaps: SEED_OVERLAPS_DETAILED,
  campaigns: SEED_CAMPAIGNS,
  campaignCreators: SEED_CAMPAIGN_CREATORS,
  deliverables: SEED_DELIVERABLES,
};

const CREATOR_IDS = SEED_CREATORS.map((c) => c.id);
const AGENCY_ID_LIST: string[] = Object.values(AGENCY_IDS);
const DEMO_CAMPAIGN_ID_LIST: string[] = Object.values(DEMO_CAMPAIGN_IDS);
const UPSERT_CHUNK = 500;
const EMBED_BATCH = 20;

const log = (message: string) => console.log(`[seed] ${message}`);
const warn = (message: string) => console.warn(`[seed] WARNING: ${message}`);

/** Never let a key or the project URL leak into logs, whatever an upstream error message contains. */
function redact(text: string): string {
  let out = text;
  for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "GEMINI_API_KEY", "NEXT_PUBLIC_SUPABASE_URL"]) {
    const value = process.env[name];
    if (value && value.length >= 8) out = out.split(value).join(`<${name}>`);
  }
  return out;
}

type DbError = { message: string; code?: string; details?: string | null; hint?: string | null };

class SeedError extends Error {
  constructor(step: string, error: DbError | Error | string, hint?: string) {
    const e = typeof error === "string" ? { message: error } : (error as DbError);
    const parts = [
      `${step}: ${e.code ? `[${e.code}] ` : ""}${e.message}`,
      e.details ? `details: ${e.details}` : "",
      e.hint ? `hint: ${e.hint}` : "",
      hint ? `→ ${hint}` : "",
    ].filter(Boolean);
    super(redact(parts.join("\n        ")));
    this.name = "SeedError";
  }
}

/* ================================================================== */
/* Dry run                                                            */
/* ================================================================== */
function envStatus(): string {
  const has = (name: string) => (process.env[name] ? "set" : "MISSING");
  return `NEXT_PUBLIC_SUPABASE_URL ${has("NEXT_PUBLIC_SUPABASE_URL")} · SUPABASE_SERVICE_ROLE_KEY ${has("SUPABASE_SERVICE_ROLE_KEY")} · GEMINI_API_KEY ${has("GEMINI_API_KEY")}`;
}

function summarize(report: Report): string {
  const counts = `${DATA.agencies.length} agencies, ${DATA.creators.length} creators, ${DATA.overlaps.length} overlaps, ${DATA.campaigns.length} campaigns, ${DATA.campaignCreators.length} campaign_creators, ${DATA.deliverables.length} deliverables`;
  return report.ok
    ? `data OK — ${report.passed} invariants passed${report.notes.length ? `, ${report.notes.length} note(s)` : ""} (${counts})`
    : `data INVALID — ${report.failures.length} invariant(s) failed:\n${report.failures.map((f) => `        - ${f}`).join("\n")}`;
}

/* ================================================================== */
/* Live: preflight                                                    */
/* ================================================================== */
type Db = SupabaseClient;

/** Columns the seed writes, per table (keys of the row builders) — probed before the first write. */
const WRITE_COLUMNS: Record<string, string[]> = {
  agencies: Object.keys(toAgencyRow(SEED_AGENCIES[0])),
  creators: Object.keys(toCreatorRow(SEED_CREATORS[0])),
  creator_overlaps: Object.keys(toOverlapRow(SEED_OVERLAPS[0])),
  campaigns: Object.keys(toCampaignRow(SEED_CAMPAIGNS[0])),
  campaign_creators: Object.keys(toCampaignCreatorRow(SEED_CAMPAIGN_CREATORS[0])),
  deliverables: Object.keys(toDeliverableRow(SEED_DELIVERABLES[0], SEED_CAMPAIGNS[0].createdAt)),
};

async function countRows(db: Db, table: string): Promise<number> {
  const { count, error } = await db.from(table).select("*", { count: "exact", head: true });
  if (error) throw new SeedError(`count ${table}`, error);
  return count ?? 0;
}

/** Postgres / PostgREST codes for "that table or column does not exist". */
const SCHEMA_ERROR_CODES = ["42703", "42P01", "PGRST204", "PGRST205"];

function preflightHint(error: DbError): string {
  return SCHEMA_ERROR_CODES.includes(error.code ?? "")
    ? "the live schema differs from supabase/migrations/20261212100000_init.sql — nothing was written"
    : "could not read the table — check NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local — nothing was written";
}

/** Confirms every table / column the seed writes exists in the live schema BEFORE writing anything. */
async function preflight(db: Db) {
  const before: string[] = [];
  for (const [table, columns] of Object.entries(WRITE_COLUMNS)) {
    const { error } = await db.from(table).select(columns.join(",")).limit(1);
    if (error) throw new SeedError(`preflight ${table}`, error, preflightHint(error));
    before.push(`${table} ${await countRows(db, table)}`);
  }
  const { error } = await db.from("creators").select("id").not("embedding", "is", null).limit(1);
  if (error) throw new SeedError("preflight creators.embedding", error, preflightHint(error));
  log(`live schema OK · rows before: ${before.join(", ")}`);
}

/* ================================================================== */
/* Live: writes                                                       */
/* ================================================================== */
async function upsert(db: Db, table: string, rows: object[], onConflict: string, hint?: string) {
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + UPSERT_CHUNK), { onConflict });
    if (error) throw new SeedError(`upsert ${table}`, error, hint);
  }
  log(`${table}: upserted ${rows.length} row(s)`);
}

/** Creators whose embedded text changed since the last seed need a fresh embedding. */
async function findStaleEmbeddings(db: Db): Promise<Set<string>> {
  const { data, error } = await db.from("creators").select(CREATOR_SELECT).in("id", CREATOR_IDS);
  if (error) throw new SeedError("read creators", error);
  const seedText = new Map(SEED_CREATORS.map((c) => [c.id, creatorEmbeddingText(c)]));
  const stale = new Set<string>();
  for (const row of (data ?? []) as unknown as CreatorRow[]) {
    if (creatorEmbeddingText(toCreatorProfile(row)) !== seedText.get(row.id)) stale.add(row.id);
  }
  return stale;
}

/**
 * --prune: the ONE reset path — rpc('reset_demo') (v4, supabase/migrations/20261212190000_reset_demo_v4.sql).
 * Runs right after the campaigns upsert so a non-seed row on a seeded (campaign, creator) pair is gone
 * before campaign_creators are upserted. If the DB still runs v1 (returns void and wipes the demo
 * campaigns' rows + sets them to draft), the seeded campaigns are re-upserted and the rest of the seed
 * restores the children, so the end state is still the seed.
 */
async function resetDemo(db: Db) {
  const { data, error } = await db.rpc("reset_demo");
  if (error) throw new SeedError("rpc reset_demo", error, `apply supabase/migrations/${RESET_MIGRATION_FILE} in the Supabase SQL editor`);
  if (data == null) {
    warn(`reset_demo() returned nothing — the DB still runs v1. Apply supabase/migrations/${RESET_MIGRATION_FILE}. Re-upserting the seeded campaigns.`);
    await upsert(db, "campaigns", SEED_CAMPAIGNS.map(toCampaignRow), "id");
    return;
  }
  log(`reset_demo(): ${JSON.stringify(data)}`);
}

/** --prune --dry-run: read-only listing of what reset_demo() would delete / reset. */
async function resetDemoPreview(db: Db) {
  const seedCampaigns = new Map(SEED_CAMPAIGNS.map(toCampaignRow).map((r) => [r.id, r]));
  const seedCc = new Map(SEED_CAMPAIGN_CREATORS.map(toCampaignCreatorRow).map((r) => [r.id, r]));
  const createdAt = new Map(SEED_CAMPAIGNS.map((c) => [c.id, c.createdAt]));
  const seedDeliv = new Map(
    SEED_DELIVERABLES.map((d) => toDeliverableRow(d, createdAt.get(d.campaignId) ?? SEED_CAMPAIGNS[0].createdAt)).map((r) => [r.id, r]),
  );
  const read = async <T,>(table: string, columns: string, column: string, ids: string[]) => {
    const { data, error } = await db.from(table).select(columns).in(column, ids);
    if (error) throw new SeedError(`read ${table}`, error);
    return (data ?? []) as T[];
  };
  type CRow = { id: string; pitch_slug: string | null; brand_name: string; status: string; created_at: string };
  type CcRow = { id: string; campaign_id: string; creator_id: string; offer_status: string };
  type DRow = { id: string; campaign_id: string; status: string; video_url: string; audit_json: unknown; brand_feedback: string | null };
  const campaigns = await read<CRow>("campaigns", "id, pitch_slug, brand_name, status, created_at", "agency_id", AGENCY_ID_LIST);
  const ccs = await read<CcRow>("campaign_creators", "id, campaign_id, creator_id, offer_status", "campaign_id", DEMO_CAMPAIGN_ID_LIST);
  const delivs = await read<DRow>("deliverables", "id, campaign_id, status, video_url, audit_json, brand_feedback", "campaign_id", DEMO_CAMPAIGN_ID_LIST);
  // jsonb comes back with Postgres' key order, so compare with keys sorted recursively.
  const canon = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(canon)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])]))
        : (v ?? null);
  const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

  const lines: string[] = [];
  const delC = campaigns.filter((c) => !seedCampaigns.has(c.id));
  lines.push(`would DELETE ${delC.length} non-seed campaign(s) of the demo agencies (and their rows):`);
  delC.forEach((c) => lines.push(`    ${c.id}  ${c.pitch_slug ?? "-"}  "${c.brand_name}"  ${c.status}  created ${c.created_at}`));
  const delCc = ccs.filter((r) => !seedCc.has(r.id));
  lines.push(`would DELETE ${delCc.length} non-seed campaign_creators on the demo campaigns:`);
  delCc.forEach((r) => lines.push(`    ${r.id}  campaign ${r.campaign_id.slice(-2)}  creator ${r.creator_id.slice(-2)}  ${r.offer_status}`));
  const delD = delivs.filter((r) => !seedDeliv.has(r.id));
  lines.push(`would DELETE ${delD.length} non-seed deliverables on the demo campaigns:`);
  delD.forEach((r) => lines.push(`    ${r.id}  campaign ${r.campaign_id.slice(-2)}  ${r.status}  ${r.video_url}`));

  lines.push("would RESET (seeded rows that differ from the seed, or are missing):");
  let resets = 0;
  for (const [id, seed] of seedCampaigns) {
    const live = campaigns.find((c) => c.id === id);
    if (!live) { resets++; lines.push(`    campaign ${seed.pitch_slug}: missing → re-insert`); }
    else if (live.status !== seed.status) { resets++; lines.push(`    campaign ${seed.pitch_slug}: status ${live.status} → ${seed.status}`); }
  }
  for (const [id, seed] of seedCc) {
    const live = ccs.find((r) => r.id === id);
    if (!live) { resets++; lines.push(`    campaign_creator ${id.slice(-2)}: missing → re-insert`); }
    else if (live.offer_status !== seed.offer_status) { resets++; lines.push(`    campaign_creator ${id.slice(-2)}: offer_status ${live.offer_status} → ${seed.offer_status}`); }
  }
  for (const [id, seed] of seedDeliv) {
    const live = delivs.find((r) => r.id === id);
    if (!live) { resets++; lines.push(`    deliverable ${id.slice(-2)}: missing → re-insert`); continue; }
    const diffs = [
      live.status !== seed.status && `status ${live.status} → ${seed.status}`,
      !same(live.audit_json, seed.audit_json) && "audit_json",
      !same(live.brand_feedback, seed.brand_feedback) && "brand_feedback",
    ].filter(Boolean);
    if (diffs.length) { resets++; lines.push(`    deliverable ${id.slice(-2)}: ${diffs.join(", ")}`); }
  }
  if (!resets) lines.push("    nothing — status / offer_status / audit_json / brand_feedback already match the seed");
  lines.forEach((l) => console.log(`         ${l}`));
}

/* ================================================================== */
/* Live: embeddings                                                   */
/* ================================================================== */
type Embedder = (texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY") => Promise<number[][]>;

async function createEmbedder(apiKey: string): Promise<Embedder> {
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 60_000, retryOptions: { attempts: 5, initialDelay: 2, maxDelay: 30 } },
  });
  const embedBatch = async (texts: string[], taskType: string): Promise<number[][]> => {
    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: texts,
      config: { taskType, outputDimensionality: EMBEDDING_DIMS },
    });
    const vectors = (response.embeddings ?? []).map((e) => e.values ?? []);
    if (vectors.length !== texts.length || vectors.some((v) => v.length !== EMBEDDING_DIMS)) {
      throw new Error(
        `${EMBEDDING_MODEL} returned ${vectors.length} embedding(s) of ${vectors[0]?.length ?? 0} dims for ${texts.length} text(s); expected ${EMBEDDING_DIMS} dims each`,
      );
    }
    return vectors.map(l2Normalize);
  };
  let oneByOne = false;
  return async (texts, taskType) => {
    if (!oneByOne || texts.length === 1) {
      try {
        return await embedBatch(texts, taskType);
      } catch (e) {
        // Auth / quota errors will not get better one text at a time; anything else may be a
        // "one input per request" limit, so retry this and all later batches text by text.
        const status = (e as { status?: number }).status;
        if (texts.length === 1 || status === 401 || status === 403 || status === 429) throw e;
        warn(`batch embedding failed (${redact(e instanceof Error ? e.message : String(e)).slice(0, 200)}) — retrying one text per request`);
        oneByOne = true;
      }
    }
    const vectors: number[][] = [];
    for (const text of texts) vectors.push(...(await embedBatch([text], taskType)));
    return vectors;
  };
}

/** Returns false when embeddings could not be (fully) written. */
async function embedCreators(db: Db, embedder: Embedder | null, stale: Set<string>): Promise<boolean> {
  const { data, error } = await db.from("creators").select("id").in("id", CREATOR_IDS).is("embedding", null);
  if (error) throw new SeedError("read creators without embedding", error);
  const missing = new Set(((data ?? []) as { id: string }[]).map((row) => row.id));
  const targets = SEED_CREATORS.filter((c) => flags.reembed || missing.has(c.id) || stale.has(c.id));
  if (targets.length === 0) {
    log("embeddings: all 40 creators already embedded (use --reembed to force)");
    return true;
  }
  if (!embedder) {
    warn(
      `GEMINI_API_KEY is missing — skipped embeddings for ${targets.length} creator(s). match_creators() ignores creators without an embedding; set the key and re-run \`npm run db:seed\`.`,
    );
    return false;
  }
  const staleCount = targets.filter((c) => stale.has(c.id) && !missing.has(c.id)).length;
  log(
    `embeddings: ${targets.length} creator(s) to embed with ${EMBEDDING_MODEL} @ ${EMBEDDING_DIMS} dims${flags.reembed ? " (--reembed)" : staleCount ? ` (${staleCount} with changed text)` : ""}`,
  );
  for (let i = 0; i < targets.length; i += EMBED_BATCH) {
    const batch = targets.slice(i, i + EMBED_BATCH);
    const vectors = await embedder(batch.map(creatorEmbeddingText), "RETRIEVAL_DOCUMENT");
    const rows = batch.map((c, k) => ({ ...toCreatorRow(c), embedding: toVectorLiteral(vectors[k]) }));
    const { error: writeError } = await db.from("creators").upsert(rows, { onConflict: "id" });
    if (writeError) throw new SeedError("write creator embeddings", writeError);
    log(`embeddings: ${Math.min(i + EMBED_BATCH, targets.length)}/${targets.length} written`);
  }
  return true;
}

/* ================================================================== */
/* Live: verification                                                 */
/* ================================================================== */
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
const iso = (value: string | undefined) => (value ? new Date(value).toISOString() : value);

function diffCount<T extends { id: string }>(label: string, expected: T[], found: T[], normalize: (x: T) => unknown): string | null {
  const foundById = new Map(found.map((x) => [x.id, x]));
  const wrong = expected.filter((e) => {
    const f = foundById.get(e.id);
    return !f || JSON.stringify(sortKeys(plain(normalize(f)))) !== JSON.stringify(sortKeys(plain(normalize(e))));
  });
  return wrong.length ? `${label}: ${wrong.length} row(s) differ from the seed (e.g. ${wrong[0].id})` : null;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, sortKeys(v)]),
    );
  }
  return value;
}

async function selectAll<T>(db: Db, table: string, columns: string, column: string, values: string[]): Promise<T[]> {
  const { data, error } = await db.from(table).select(columns).in(column, values).limit(5000);
  if (error) throw new SeedError(`verify ${table}`, error);
  return (data ?? []) as unknown as T[];
}

async function verify(db: Db, embedder: Embedder | null, embeddingsExpected: boolean): Promise<boolean> {
  const problems: string[] = [];
  const notes: string[] = [];

  const agencyRows = await selectAll<AgencyRow>(db, "agencies", "*", "id", AGENCY_ID_LIST);
  const creatorRows = await selectAll<CreatorRow>(db, "creators", CREATOR_SELECT, "id", CREATOR_IDS);
  const overlapRows = await selectAll<CreatorOverlapRow>(db, "creator_overlaps", "*", "agency_id", AGENCY_ID_LIST);
  const campaignRows = await selectAll<CampaignRow>(db, "campaigns", "*", "id", DEMO_CAMPAIGN_ID_LIST);
  const campaignCreatorRows = await selectAll<CampaignCreatorRow>(db, "campaign_creators", "*", "campaign_id", DEMO_CAMPAIGN_ID_LIST);
  const deliverableRows = await selectAll<DeliverableRow>(db, "deliverables", "*", "campaign_id", DEMO_CAMPAIGN_ID_LIST);
  const embeddingRows = await selectAll<{ id: string; embedding: unknown }>(db, "creators", "id, embedding", "id", CREATOR_IDS);

  // 1. Row counts.
  const seedPairs = new Map(SEED_OVERLAPS.map((o) => [pairKey(o.a, o.b), o.overlapPct]));
  const seedOverlapRows = overlapRows.filter((row) => seedPairs.has(pairKey(row.creator_a_id, row.creator_b_id)));
  const seedCampaignCreatorIds = new Set(SEED_CAMPAIGN_CREATORS.map((cc) => cc.id));
  const seedDeliverableIds = new Set(SEED_DELIVERABLES.map((d) => d.id));
  const embedded = embeddingRows.filter((row) => row.embedding !== null && row.embedding !== undefined);
  const counts: [label: string, found: number, expected: number, extra: number][] = [
    ["agencies", agencyRows.length, SEED_AGENCIES.length, 0],
    ["creators", creatorRows.length, SEED_CREATORS.length, 0],
    ["creator_overlaps", seedOverlapRows.length, SEED_OVERLAPS.length, overlapRows.length - seedOverlapRows.length],
    ["campaigns", campaignRows.length, SEED_CAMPAIGNS.length, 0],
    [
      "campaign_creators",
      campaignCreatorRows.filter((row) => seedCampaignCreatorIds.has(row.id)).length,
      SEED_CAMPAIGN_CREATORS.length,
      campaignCreatorRows.filter((row) => !seedCampaignCreatorIds.has(row.id)).length,
    ],
    [
      "deliverables",
      deliverableRows.filter((row) => seedDeliverableIds.has(row.id)).length,
      SEED_DELIVERABLES.length,
      deliverableRows.filter((row) => !seedDeliverableIds.has(row.id)).length,
    ],
  ];
  log("verification (rows read back from Supabase):");
  for (const [label, found, expected, extra] of counts) {
    const ok = found === expected;
    console.log(`         ${ok ? "ok  " : "FAIL"} ${label.padEnd(28)} ${String(found).padStart(4)} / ${expected}${extra ? `   (+${extra} non-seed row(s))` : ""}`);
    if (!ok) problems.push(`${label}: found ${found}, expected ${expected}`);
    if (extra) notes.push(`${label}: ${extra} non-seed row(s) on seed fixtures — \`npm run db:seed -- --prune\` (reset_demo) removes them`);
  }
  // Embeddings are only a hard requirement when this run was able to write them.
  const allEmbedded = embedded.length === SEED_CREATORS.length;
  console.log(
    `         ${allEmbedded ? "ok  " : embeddingsExpected ? "FAIL" : "skip"} ${"creators.embedding not null".padEnd(28)} ${String(embedded.length).padStart(4)} / ${SEED_CREATORS.length}`,
  );
  if (!allEmbedded && embeddingsExpected) {
    problems.push(`creators.embedding: ${embedded.length} of ${SEED_CREATORS.length} creators have an embedding`);
  } else if (!allEmbedded) {
    notes.push(`${SEED_CREATORS.length - embedded.length} creator(s) have no embedding yet — match_creators() will not return them`);
  }

  // 2. Content: what the app will read (via the shared mappers) must equal the seed entities.
  const creators = creatorRows.map(toCreatorProfile);
  const contentProblems = [
    diffCount("agencies", SEED_AGENCIES, agencyRows.map(toAgencyTenant), (x) => x),
    diffCount("creators", SEED_CREATORS, creators, (x) => x),
    diffCount("campaigns", SEED_CAMPAIGNS, campaignRows.map(toCampaign), (x) => ({ ...x, createdAt: iso(x.createdAt) })),
    diffCount(
      "campaign_creators",
      SEED_CAMPAIGN_CREATORS,
      campaignCreatorRows.map((row) => toCampaignCreator(row)),
      (x) => x,
    ),
    diffCount("deliverables", SEED_DELIVERABLES, deliverableRows.map(toDeliverableItem), (x) => ({
      ...x,
      createdAt: iso(x.createdAt),
    })),
  ].filter((p): p is string => p !== null);
  const overlapMismatches = seedOverlapRows.filter(
    (row) => Number(row.overlap_pct) !== seedPairs.get(pairKey(row.creator_a_id, row.creator_b_id)),
  ).length;
  if (overlapMismatches) contentProblems.push(`creator_overlaps: ${overlapMismatches} value(s) differ from the seed`);
  problems.push(...contentProblems);
  console.log(`         ${contentProblems.length ? "FAIL" : "ok  "} content read back through src/lib/supabase/mappers.ts equals the seed`);

  // 3. The demo story, recomputed from the DB rows.
  const story = new Report();
  const result = checkDemoStory(
    story,
    creators,
    overlapRows.map((row) => ({ a: row.creator_a_id, b: row.creator_b_id, overlapPct: Number(row.overlap_pct) })),
  );
  console.log(
    `         ${story.ok ? "ok  " : "FAIL"} demo story from DB rows: naive ${(result.naiveMix.avgOverlapPct * 100).toFixed(1)}% overlap → optimized ${(result.optimizedMix.avgOverlapPct * 100).toFixed(1)}%, unique reach ${result.naiveMix.uniqueReach} → ${result.optimizedMix.uniqueReach} (+${(result.gain * 100).toFixed(1)}%)`,
  );
  problems.push(...story.failures.map((f) => `demo story: ${f}`));

  // 4. Embeddings: dimensions, unit length, and the match_creators() RPC end to end.
  if (embedded.length > 0) {
    const vectors = embedded.map((row) => ({ id: row.id, values: parseVectorLiteral(row.embedding) }));
    const badVectors = vectors.filter(
      (v) => !v.values || v.values.length !== EMBEDDING_DIMS || Math.abs(Math.hypot(...v.values) - 1) > 1e-3,
    );
    console.log(`         ${badVectors.length ? "FAIL" : "ok  "} ${embedded.length} embedding(s): ${EMBEDDING_DIMS} dims, unit length`);
    if (badVectors.length) problems.push(`embeddings: ${badVectors.length} vector(s) with wrong dimensions / norm`);

    const probe = embeddingRows.find((row) => row.id === CREATOR_IDS[0] && row.embedding != null) ?? embedded[0];
    const probeCreator = SEED_CREATORS.find((c) => c.id === probe.id) as CreatorProfile;
    const probeVector = parseVectorLiteral(probe.embedding);
    const { data, error } = await db.rpc("match_creators", {
      p_agency_id: probeCreator.agencyId,
      p_query_embedding: probeVector ? toVectorLiteral(probeVector) : probe.embedding,
      p_match_count: 3,
    });
    const top = ((data ?? []) as { id: string; similarity: number }[])[0];
    const rpcOk = !error && top?.id === probe.id && top.similarity > 0.999;
    console.log(
      `         ${rpcOk ? "ok  " : "FAIL"} match_creators(${probeCreator.handle}'s own embedding) → top hit ${top ? `${top.id === probe.id ? probeCreator.handle : top.id} (similarity ${Number(top.similarity).toFixed(4)})` : "none"}`,
    );
    if (!rpcOk) problems.push(`match_creators RPC self-match failed${error ? `: ${redact(error.message)}` : ""}`);

    // Informational: what the VOLTZ brief retrieves semantically within Wave (P3's first stage).
    const voltz = SEED_CAMPAIGNS.find((c) => c.id === DEMO_CAMPAIGN_IDS.voltz);
    if (embedder && voltz?.brief && embedded.length === SEED_CREATORS.length) {
      try {
        const query = `${voltz.brief.industry}. ${voltz.brief.objective} Target audience: ${voltz.brief.targetAudience}`;
        const [queryVector] = await embedder([query], "RETRIEVAL_QUERY");
        const { data: hits, error: hitError } = await db.rpc("match_creators", {
          p_agency_id: AGENCY_IDS.wave,
          p_query_embedding: toVectorLiteral(queryVector),
          p_match_count: 10,
        });
        if (hitError) throw new Error(hitError.message);
        const line = ((hits ?? []) as { handle: string; niche: string; similarity: number }[])
          .map((h) => `${h.handle} ${h.niche} ${Number(h.similarity).toFixed(3)}`)
          .join(" · ");
        console.log(`         info semantic probe — VOLTZ brief → top 10 Wave creators: ${line}`);
      } catch (e) {
        notes.push(`semantic probe skipped: ${redact(e instanceof Error ? e.message : String(e))}`);
      }
    }
  }

  for (const note of notes) console.log(`         note ${note}`);
  for (const problem of problems) console.error(`         FAIL ${problem}`);
  return problems.length === 0;
}

/* ================================================================== */
/* Main                                                               */
/* ================================================================== */
async function main() {
  if (flags.help) {
    console.log(
      [
        "Usage: npm run db:seed [-- <flags>]   |   npm run db:seed:dry",
        "  --dry-run   validate the seed data and print the report; no network, no DB",
        "  --reembed   re-embed every creator, not only those without an embedding",
        "  --prune     call rpc('reset_demo'): delete non-seed campaigns / rows of the demo agencies, restore the seeded rows",
        "  --prune --dry-run   read-only: list what reset_demo() would delete / reset (needs .env.local)",
      ].join("\n"),
    );
    return;
  }
  const unknown = argv.filter((a) => !KNOWN_FLAGS.includes(a));
  if (unknown.length) {
    // Never fall through to a real seed on a typo such as `--dryrun`.
    console.error(`[seed] unknown argument(s): ${unknown.join(" ")} — nothing was done. See --help.`);
    process.exit(1);
  }

  loadEnv({ path: ".env.local", quiet: true });

  const report = runInvariants(DATA);
  if (flags.dryRun) {
    console.log(`[seed] DRY RUN — no DB writes${flags.prune ? " (--prune: read-only DB reads for the reset_demo preview)" : ", no network"}`);
    report.print();
    const migration = resetMigrationIsCurrent();
    console.log(`         ${migration.ok ? "ok  " : "FAIL"} ${RESET_MIGRATION_FILE} matches the seed data${migration.reason ? ` — ${migration.reason}` : ""}`);
    console.log("");
    log(summarize(report));
    log(`env (.env.local): ${envStatus()}`);
    let ok = report.ok && migration.ok;
    if (flags.prune) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !key) {
        warn("--prune --dry-run needs NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to read the live DB (read-only)");
        ok = false;
      } else {
        const { createClient } = await import("@supabase/supabase-js");
        const db: Db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
        log("reset_demo() preview (read-only, nothing is written):");
        await resetDemoPreview(db);
      }
    }
    process.exit(ok ? 0 : 1);
  }
  if (!report.ok) {
    console.error(`[seed] ${summarize(report)}`);
    console.error("[seed] nothing was written — fix supabase/seed/data.ts (details: npm run db:seed:dry)");
    process.exit(1);
  }
  log(summarize(report));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(`[seed] cannot seed — ${envStatus()}`);
    console.error("[seed] add the missing value(s) to .env.local (service role key: Supabase → Project Settings → API). Nothing was written.");
    process.exit(1);
  }

  const { createClient } = await import("@supabase/supabase-js");
  const db: Db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const geminiKey = process.env.GEMINI_API_KEY;
  const embedder = geminiKey ? await createEmbedder(geminiKey) : null;

  await preflight(db);
  const stale = await findStaleEmbeddings(db);

  await upsert(db, "agencies", SEED_AGENCIES.map(toAgencyRow), "id");
  await upsert(db, "creators", SEED_CREATORS.map(toCreatorRow), "id");
  await upsert(db, "creator_overlaps", SEED_OVERLAPS.map(toOverlapRow), "creator_a_id,creator_b_id");
  await upsert(db, "campaigns", SEED_CAMPAIGNS.map(toCampaignRow), "id");
  if (flags.prune) await resetDemo(db);
  await upsert(
    db,
    "campaign_creators",
    SEED_CAMPAIGN_CREATORS.map(toCampaignCreatorRow),
    "id",
    "if this is a unique (campaign_id, creator_id) violation, a non-seed row sits on a demo campaign — re-run with `npm run db:seed -- --prune`",
  );
  const campaignCreatedAt = new Map(SEED_CAMPAIGNS.map((c) => [c.id, c.createdAt]));
  await upsert(
    db,
    "deliverables",
    SEED_DELIVERABLES.map((d) => toDeliverableRow(d, campaignCreatedAt.get(d.campaignId) ?? SEED_CAMPAIGNS[0].createdAt)),
    "id",
  );

  let embeddingsOk = false;
  let embeddingError: string | null = null;
  try {
    embeddingsOk = await embedCreators(db, embedder, stale);
  } catch (e) {
    embeddingError = redact(e instanceof Error ? e.message : String(e));
    console.error(`[seed] embeddings FAILED (rows are seeded, vectors are not): ${embeddingError}`);
  }

  const verified = await verify(db, embedder, embeddingsOk);
  if (embeddingError) {
    console.error("[seed] DONE WITH ERRORS — data rows are in place, embeddings failed (see above). Re-run `npm run db:seed` to retry.");
    process.exit(1);
  }
  if (!verified) {
    console.error("[seed] DONE WITH ERRORS — verification failed (see FAIL lines above).");
    process.exit(1);
  }
  log(embeddingsOk ? "done — database matches the seed." : "done — database matches the seed, EXCEPT embeddings (GEMINI_API_KEY missing).");
}

main().catch((e) => {
  console.error(`[seed] FAILED — ${redact(e instanceof Error ? (e instanceof SeedError ? e.message : (e.stack ?? e.message)) : String(e))}`);
  process.exit(1);
});
