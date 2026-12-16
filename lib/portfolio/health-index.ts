import type { VehicleKpi } from './types';

type HealthKey = 'uptimePct' | 'comebackJobs' | 'avgWaitHours' | 'visits';
type Band = readonly [minimum: number, score: number];

export interface HealthMeasure {
  key: HealthKey;
  label: string;
  weight: number;
  /** Inclusive lower bounds in ascending order. Uptime uses its percentage directly. */
  bands: readonly Band[];
}

export const HEALTH_MEASURES: readonly HealthMeasure[] = [
  { key: 'uptimePct', label: 'Uptime', weight: 0.4, bands: [] },
  { key: 'comebackJobs', label: 'Comeback jobs', weight: 0.3, bands: [[0, 100], [1, 90], [2, 75], [3, 50]] },
  { key: 'avgWaitHours', label: 'Average service wait (h)', weight: 0.1, bands: [[0, 100], [0.3, 90], [0.5, 85], [1, 50]] },
  { key: 'visits', label: 'Visits', weight: 0.2, bands: [[0, 100], [6, 90], [10, 80], [13, 60]] },
];

const MAX_SCORE = 100;
/** Float sums of decimal weights drift by a few ulps (0.35 + 0.25 + 0.15 + 0.25), so allow a hair. */
const WEIGHT_TOLERANCE = 1e-9;
const totalWeight = HEALTH_MEASURES.reduce((sum, m) => sum + m.weight, 0);
if (Math.abs(totalWeight - 1) > WEIGHT_TOLERANCE) throw new Error('Health index weights must sum to one');

function measureScore(row: VehicleKpi, { key, bands }: HealthMeasure) {
  const value = row[key];
  if (value === null || (key === 'avgWaitHours' && !row.waitTickets)) return null;
  if (!bands.length) return Math.max(0, Math.min(MAX_SCORE, value));
  for (let i = bands.length - 1; i > 0; i--) {
    if (value >= bands[i][0]) return bands[i][1];
  }
  return bands[0][1];
}

/** Keep full precision for group means. Round only for display and export. */
export function healthIndex(row: VehicleKpi) {
  const scores = HEALTH_MEASURES.map(m => ({ ...m, score: measureScore(row, m) }));
  const weight = scores.reduce((sum, m) => sum + (m.score === null ? 0 : m.weight), 0);
  const measures = scores.map(({ key, label, score, weight: share }) => ({
    key, label, score, contribution: score === null ? null : score * share / weight,
  }));
  const index = measures.reduce((sum, m) => sum + (m.contribution ?? 0), 0);
  return { index: Math.min(index, MAX_SCORE), measures };
}

/** Derive labels from the exact thresholds used for scoring. */
export function scoringRows({ key, bands }: HealthMeasure) {
  if (!bands.length) return [{ range: `0–${MAX_SCORE}%`, score: 'Uptime %' }];
  return bands.map(([start, score], i) => {
    const end = bands[i + 1]?.[0];
    if (end === undefined) return { range: `${start} or more`, score };
    if (key === 'avgWaitHours') {
      return { range: start ? `${start} to under ${end}` : `Under ${end}`, score };
    }
    return { range: end === start + 1 ? String(start) : `${start}–${end - 1}`, score };
  });
}
