import { getDefaultPeriod } from './aggregator';

/** Longest period a request may ask for; bounds the cost of fleet-wide queries. */
const MAX_PERIOD_DAYS = 3 * 366;

export type PeriodParseResult =
  | { ok: true; startDate: Date; endDate: Date }
  | { ok: false; error: string };

function parseDate(value: string | null): Date | null | 'invalid' {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
}

/** Validate `start` / `end` query params; missing values fall back to the default 12-month period. */
export function parsePeriodParams(params: URLSearchParams): PeriodParseResult {
  const fallback = getDefaultPeriod();
  const start = parseDate(params.get('start'));
  const end = parseDate(params.get('end'));
  if (start === 'invalid' || end === 'invalid') return { ok: false, error: 'Invalid start or end date' };
  const startDate = start ?? fallback.startDate;
  const endDate = end ?? fallback.endDate;
  if (startDate >= endDate) return { ok: false, error: 'Start date must be before end date' };
  if ((endDate.getTime() - startDate.getTime()) / 86_400_000 > MAX_PERIOD_DAYS) {
    return { ok: false, error: 'Period may be at most 3 years' };
  }
  return { ok: true, startDate, endDate };
}
