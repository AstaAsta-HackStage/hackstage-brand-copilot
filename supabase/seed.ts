/**
 * Idempotent seed (owner: P1). Run: npm run db:seed   (dry: npm run db:seed:dry)
 * STRUCTURE ONLY — steps to implement:
 *  1. load .env.local (dotenv), create service-role client
 *  2. upsert agencies → creators → creator_overlaps → campaigns
 *  3. embed bio_summary with gemini-embedding-001 @ 768 dims (only where embedding is null; --reembed to force)
 */
import "dotenv/config";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  console.log(`[seed] TODO — dryRun=${dryRun}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
