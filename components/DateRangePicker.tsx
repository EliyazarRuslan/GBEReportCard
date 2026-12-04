'use client';

import { useId, useState } from 'react';
import { formatDate } from '../lib/format';
import { trailingPeriod, yearToDatePeriod, type ReportPeriod } from '../lib/report-period';
import { Segmented } from './ui/Segmented';

type Preset = '12m' | '6m' | 'ytd' | 'custom';

const PRESETS: readonly { value: Preset; label: string }[] = [
  { value: '12m', label: '12 months' },
  { value: '6m', label: '6 months' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'custom', label: 'Custom' },
];

function toInputDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

function sameDay(a: Date, b: Date): boolean {
  return toInputDate(a) === toInputDate(b);
}

function presetOf(period: ReportPeriod): Preset {
  const candidates: [Preset, ReportPeriod][] = [['12m', trailingPeriod(12)], ['6m', trailingPeriod(6)], ['ytd', yearToDatePeriod()]];
  const hit = candidates.find(([, p]) => sameDay(p.start, period.start) && sameDay(p.end, period.end));
  return hit ? hit[0] : 'custom';
}

function periodFor(preset: Exclude<Preset, 'custom'>): ReportPeriod {
  if (preset === '6m') return trailingPeriod(6);
  if (preset === 'ytd') return yearToDatePeriod();
  return trailingPeriod(12);
}

interface DateRangePickerProps {
  period: ReportPeriod;
  onChange: (period: ReportPeriod) => void;
}

/** Report period: presets (12 months by default) or a custom range. */
export function DateRangePicker({ period, onChange }: DateRangePickerProps) {
  const startId = useId();
  const endId = useId();
  const [preset, setPreset] = useState<Preset>(() => presetOf(period));
  const [start, setStart] = useState(() => toInputDate(period.start));
  const [end, setEnd] = useState(() => toInputDate(period.end));
  const invalid = !start || !end || start >= end;

  function choose(next: Preset) {
    setPreset(next);
    if (next === 'custom') return;
    const p = periodFor(next);
    setStart(toInputDate(p.start));
    setEnd(toInputDate(p.end));
    onChange(p);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented label="Report period" value={preset} options={PRESETS} onChange={choose} />
      {preset === 'custom' ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={e => {
            e.preventDefault();
            if (!invalid) onChange({ start: new Date(`${start}T00:00:00Z`), end: new Date(`${end}T00:00:00Z`) });
          }}
        >
          <label htmlFor={startId} className="sr-only">From</label>
          <input id={startId} type="date" value={start} onChange={e => setStart(e.target.value)}
            className="min-h-9 rounded-[var(--radius-control)] border border-rule bg-sheet px-2 text-[13px] text-ink" />
          <span className="text-ink-4" aria-hidden>–</span>
          <label htmlFor={endId} className="sr-only">To</label>
          <input id={endId} type="date" value={end} onChange={e => setEnd(e.target.value)}
            className="min-h-9 rounded-[var(--radius-control)] border border-rule bg-sheet px-2 text-[13px] text-ink" />
          <button type="submit" disabled={invalid}
            className="min-h-9 rounded-[var(--radius-control)] bg-brass px-3.5 text-[13px] font-semibold text-white hover:bg-brass-hover disabled:opacity-50">
            Apply
          </button>
        </form>
      ) : (
        <span className="num text-[13px] text-ink-3">
          {formatDate(period.start.toISOString())} – {formatDate(period.end.toISOString())}
        </span>
      )}
    </div>
  );
}
