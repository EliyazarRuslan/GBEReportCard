import { VISIT_KM_WINDOW } from './workshop';

const DAY_MS = 86_400_000;
const DAYS_PER_YEAR = 365;
const CENTS_PER_DOLLAR = 100;
/**
 * No truck covers this much every day between two visits. A higher rate means a
 * mistyped odometer reading (e.g. 2.5 million km in three months), and one such
 * vehicle would swamp its whole group's cost per km once extrapolated.
 */
export const MAX_PLAUSIBLE_KM_PER_DAY = 1000;

export interface MileageReading {
  mileage: number;
  reportdate: Date | null;
  actfinish: Date;
}

export function periodDaysOf(start: Date | string, end: Date | string): number {
  return Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / DAY_MS));
}

/** Check-in order, with lower readings first for simultaneous check-ins. */
function mileageRange(readings: readonly MileageReading[]) {
  const points = readings
    .filter(r => Number.isFinite(r.mileage) && r.mileage > 0)
    .map(r => ({ km: r.mileage, time: (r.reportdate ?? r.actfinish).getTime() }))
    .sort((a, b) => a.time - b.time || a.km - b.km);
  // Walk backwards to discard typos above any subsequent reading.
  const last = points.at(-1);
  let first = last;
  for (let i = points.length - 2; i >= 0; i--) {
    if (first && points[i].km <= first.km) first = points[i];
  }
  return { first, last };
}

/** Keep raw endpoints for the vehicle report. Price the extrapolated period distance at full precision. */
export function extrapolateMileage(readings: readonly MileageReading[], periodDays: number, totalCost: number) {
  const { first, last } = mileageRange(readings);
  const mileageDelta = first && last ? last.km - first.km : null;
  const elapsedDays = first && last ? (last.time - first.time) / DAY_MS : 0;
  const measured = mileageDelta !== null && mileageDelta > VISIT_KM_WINDOW && elapsedDays >= 1
    ? mileageDelta / elapsedDays : null;
  const rate = measured !== null && measured <= MAX_PLAUSIBLE_KM_PER_DAY ? measured : null;
  const kmPeriod = rate === null ? null : rate * periodDays;
  return {
    mileageStart: first?.km ?? null,
    mileageEnd: last?.km ?? null,
    mileageDelta,
    mileagePerYear: rate === null ? null : Math.round(rate * DAYS_PER_YEAR),
    kmPeriod,
    costPerKm: kmPeriod === null ? null : Math.round(totalCost / kmPeriod * CENTS_PER_DOLLAR) / CENTS_PER_DOLLAR,
  };
}
