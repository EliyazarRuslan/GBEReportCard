import type { PortfolioReport } from '../lib/portfolio/types';
import { assemblePortfolio } from './portfolio-assemble';
import { getPortfolioRaw } from './queries/portfolio';

/** Portfolio results are reused for this long per period (the queries scan the whole fleet). */
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHED_PERIODS = 12;

interface Entry {
  at: number;
  promise: Promise<PortfolioReport>;
}

// Module-level cache: one per server process. Concurrent requests for the
// same period share the in-flight promise instead of re-running the queries.
const cache = new Map<string, Entry>();

function keyOf(startDate: Date, endDate: Date): string {
  return `${startDate.toISOString()}|${endDate.toISOString()}`;
}

function evictStale(now: number): void {
  for (const [key, entry] of cache) {
    if (now - entry.at > CACHE_TTL_MS) cache.delete(key);
  }
  while (cache.size >= MAX_CACHED_PERIODS) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/** Portfolio KPI rows for every warrantied vehicle over the period. */
export function getPortfolioReport(
  startDate: Date,
  endDate: Date,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<PortfolioReport> {
  const key = keyOf(startDate, endDate);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && !fresh && now - hit.at <= CACHE_TTL_MS) return hit.promise;

  evictStale(now);
  const promise = getPortfolioRaw(startDate, endDate).then(raw => assemblePortfolio(raw, startDate, endDate));
  cache.set(key, { at: now, promise });
  // A failed run must not be served from cache.
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}
