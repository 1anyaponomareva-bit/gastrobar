/** Short in-memory cache for GET /api/erp/state — navigation/revisits skip a 1.5MB Supabase round trip. */

const STATE_TTL_MS = 20_000;

type Entry = { at: number; partsKey: string; payload: unknown };

let cache: Entry | null = null;

export function invalidateErpStateCache() {
  cache = null;
}

export function readErpStateCache(partsKey: string): unknown | null {
  if (!cache) return null;
  if (cache.partsKey !== partsKey) return null;
  if (Date.now() - cache.at >= STATE_TTL_MS) {
    cache = null;
    return null;
  }
  return cache.payload;
}

export function writeErpStateCache(partsKey: string, payload: unknown) {
  cache = { at: Date.now(), partsKey, payload };
}
