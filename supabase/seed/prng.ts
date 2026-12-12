/**
 * Deterministic randomness for the seed (owner: P1).
 * Same inputs → same numbers on every machine, so `npm run db:seed` is reproducible
 * and the demo metrics (naive ≈42% overlap → optimized ≈8%) never drift between runs.
 */

/** mulberry32 — tiny 32-bit PRNG. Returns a generator of floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a (32-bit) — turns a string key into a PRNG seed. */
export function hash32(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * One uniform float in [0, 1) per (seed, key). Keyed (not sequential) on purpose:
 * adding, removing or re-ordering creators never shifts the value of an unrelated pair.
 */
export function keyedRandom(seed: number, key: string): number {
  const next = mulberry32((hash32(key) ^ seed) >>> 0);
  next(); // discard the first draw — it is the least mixed for near-identical keys
  return next();
}
