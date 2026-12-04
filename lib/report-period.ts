export interface ReportPeriod {
  start: Date;
  end: Date;
}

/** Default reporting window length, in months (keep in step with src/aggregator.ts). */
export const DEFAULT_PERIOD_MONTHS = 12;

/** UTC midnight today: DB datetimes are SGT wall-clock tagged as UTC. */
function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/** A window of `months` months ending today. */
export function trailingPeriod(months: number): ReportPeriod {
  const end = todayUtc();
  const start = new Date(end);
  start.setUTCMonth(start.getUTCMonth() - months);
  return { start, end };
}

/** Calendar year to date. */
export function yearToDatePeriod(): ReportPeriod {
  const end = todayUtc();
  return { start: new Date(Date.UTC(end.getUTCFullYear(), 0, 1)), end };
}

/** Default reporting window: the 12 months up to today. */
export function defaultReportPeriod(): ReportPeriod {
  return trailingPeriod(DEFAULT_PERIOD_MONTHS);
}

/** Whole days in a period (at least 1). */
export function periodDays(period: { start: Date | string; end: Date | string }): number {
  const ms = new Date(period.end).getTime() - new Date(period.start).getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function periodQuery(period: ReportPeriod): string {
  return `start=${period.start.toISOString()}&end=${period.end.toISOString()}`;
}
