import { CONTRACT_LABEL, CONTRACT_NAME, isContractCode } from '../../lib/portfolio/groups';

/** Status of a figure. Red ("action") is reserved for things that need someone to act. */
export type Tone = 'good' | 'watch' | 'action' | 'neutral';

export const TONE_LABEL: Record<Tone, string> = {
  good: 'On target',
  watch: 'Watch',
  action: 'Action needed',
  neutral: '',
};

export interface Figure {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone: Tone;
  toneLabel: string;
}

/** One zero-based bar in a ranked bar list. */
export interface BarRow {
  label: string;
  value: string;
  pct: number;
  note?: string;
}

export interface ContractInfo {
  code: string;
  label: string;
  name: string;
  color: string;
}

/** Validated categorical contract colours (same as the web app's --color-mcp/cmp/pmp). */
const CONTRACT_COLOR = { CM: '#2b6cb0', CT: '#b7651b', PP: '#8e4a9c' } as const;

/** Downtime limits per year of report period; scaled to the period actually reported. */
const DOWNTIME_WATCH_PER_YEAR = 24;
const DOWNTIME_ACTION_PER_YEAR = 50;
export const COUNT_LIMITS = { watch: 0, action: 3 } as const;
export const WAIT_HOURS_LIMITS = { watch: 48, action: 120 } as const;

const DAY_MS = 86_400_000;

export function figure(fields: Omit<Figure, 'toneLabel'>): Figure {
  return { ...fields, toneLabel: TONE_LABEL[fields.tone] };
}

/** good at or below `watchAbove`, watch up to `actionAbove`, action beyond. */
export function toneFor(value: number, watchAbove: number, actionAbove: number): Tone {
  if (value > actionAbove) return 'action';
  if (value > watchAbove) return 'watch';
  return 'good';
}

export function periodDaysOf(start: Date | string, end: Date | string): number {
  return Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / DAY_MS));
}

export function downtimeTone(downtimeDays: number, periodDays: number): Tone {
  const scale = periodDays / 365;
  return toneFor(downtimeDays, DOWNTIME_WATCH_PER_YEAR * scale, DOWNTIME_ACTION_PER_YEAR * scale);
}

export function uptimePct(downtimeDays: number, periodDays: number): number {
  return Math.min(100, Math.max(0, ((periodDays - downtimeDays) / periodDays) * 100));
}

export function contractInfo(code: string | null | undefined): ContractInfo | null {
  if (!code || !isContractCode(code)) return null;
  return { code, label: CONTRACT_LABEL[code], name: CONTRACT_NAME[code], color: CONTRACT_COLOR[code] };
}

/** Bars scaled to the largest value; negative values (credit notes) draw no bar. */
export function barRows(items: readonly { label: string; amount: number; value: string; note?: string }[]): BarRow[] {
  const max = Math.max(0, ...items.map(i => i.amount));
  return items.map(i => ({
    label: i.label,
    value: i.value,
    note: i.note,
    pct: max > 0 && i.amount > 0 ? Math.max(1, Math.round((i.amount / max) * 1000) / 10) : 0,
  }));
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
