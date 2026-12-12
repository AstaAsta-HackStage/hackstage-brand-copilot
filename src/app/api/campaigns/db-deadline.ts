/**
 * Supabase answers P2's queries in well under a second. A stalled connection should end the request with a
 * 502 instead of holding it until Vercel's 300 s limit; 10 s leaves room for supabase-js's own network retry.
 */
export function dbDeadline(): AbortSignal {
  return AbortSignal.timeout(10_000);
}
