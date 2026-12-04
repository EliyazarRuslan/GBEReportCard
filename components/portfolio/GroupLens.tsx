'use client';

import { formatCostPerKm, formatDecimal, formatNumber, formatPct } from '../../lib/format';
import type { BenchmarkStats, GroupBenchmark } from '../../lib/portfolio/benchmark';
import type { CommentLine } from '../../lib/portfolio/commentary';
import type { MainGroup } from '../../lib/portfolio/types';
import { SectionHeading } from '../ui/primitives';
import { Commentary } from './Commentary';

interface Measure {
  key: string;
  label: string;
  unit: string;
  value: (s: BenchmarkStats) => number | null;
  format: (v: number | null) => string;
}

/** Zero-based magnitudes only (§14.4): bars for counts and money, uptime as text. */
const MEASURES: readonly Measure[] = [
  { key: 'downtime', label: 'Downtime', unit: 'days per vehicle', value: s => s.downtimeDaysPerVehicle, format: v => formatDecimal(v) },
  { key: 'repairs', label: 'Repairs', unit: 'per vehicle', value: s => s.repairsPerVehicle, format: v => formatDecimal(v) },
  { key: 'costkm', label: 'Cost per km', unit: 'SGD', value: s => s.costPerKm, format: v => formatCostPerKm(v) },
];

function Bar({ value, max, label, active }: { value: number | null; max: number; label: string; active: boolean }) {
  const pct = value !== null && max > 0 ? Math.max(1.5, (value / max) * 100) : 0;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="relative h-3 min-w-0 flex-1" aria-hidden>
        {value !== null && (
          <span
            className={`absolute inset-y-0 left-0 rounded-r-[4px] transition-[transform,opacity] duration-300 ease-[var(--ease-out-expo)] ${active ? 'bg-brass-text' : 'bg-steel'}`}
            style={{ width: `${pct}%` }}
          />
        )}
      </div>
      <span className="num w-[76px] shrink-0 text-right text-[13px] text-ink">{label}</span>
    </div>
  );
}

interface GroupLensProps {
  groups: readonly GroupBenchmark[];
  selected: MainGroup | 'all';
  onSelect: (group: MainGroup | 'all') => void;
  commentary: readonly CommentLine[];
}

/** Main groups side by side on the measures that separate them; a row click filters the page. */
export function GroupLens({ groups, selected, onSelect, commentary }: GroupLensProps) {
  const maxes = MEASURES.map(m => Math.max(0, ...groups.map(g => m.value(g.total) ?? 0)));

  return (
    <section aria-labelledby="lens-heading" className="sheet grid overflow-hidden lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
      <div className="px-5 py-5 sm:px-6">
        <SectionHeading
          id="lens-heading"
          title="Group lens"
          meta="Main groups compared over the period. Select a group to focus the report."
        />
        <div className="relative mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left">
            <caption className="sr-only">Uptime, downtime, repairs and cost per km by main group</caption>
            <thead>
              <tr className="text-xs text-ink-3">
                <th scope="col" className="pb-2 pr-4 font-medium">Main group</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Vehicles</th>
                <th scope="col" className="pb-2 pr-6 text-right font-medium">Uptime</th>
                {MEASURES.map(m => (
                  <th key={m.key} scope="col" className="pb-2 pr-4 font-medium">
                    {m.label} <span className="text-ink-4">· {m.unit}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(g => {
                const active = selected === g.mainGroup;
                const dimmed = selected !== 'all' && !active;
                return (
                  <tr
                    key={g.mainGroup}
                    className={`group transition-opacity duration-150 ${dimmed ? 'opacity-45 hover:opacity-80' : ''}`}
                  >
                    <th scope="row" className={`border-t border-rule-soft py-2.5 pr-4 font-normal ${active ? 'bg-brass-soft/60' : 'group-hover:bg-wash'}`}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelect(active ? 'all' : g.mainGroup)}
                        className="flex w-full cursor-pointer items-center gap-2 text-left text-sm font-semibold text-ink hover:text-brass-text"
                      >
                        <span className={`h-4 w-[3px] rounded-full ${active ? 'bg-brass' : 'bg-transparent'}`} aria-hidden />
                        {g.mainGroup}
                      </button>
                    </th>
                    <td className={`num border-t border-rule-soft py-2.5 pr-4 text-right text-[13px] text-ink-2 ${active ? 'bg-brass-soft/60' : 'group-hover:bg-wash'}`}>
                      {formatNumber(g.total.vehicles)}
                    </td>
                    <td className={`num border-t border-rule-soft py-2.5 pr-6 text-right text-[13px] font-semibold text-ink ${active ? 'bg-brass-soft/60' : 'group-hover:bg-wash'}`}>
                      {formatPct(g.total.uptimePct)}
                    </td>
                    {MEASURES.map((m, i) => {
                      const v = m.value(g.total);
                      return (
                        <td key={m.key} className={`border-t border-rule-soft py-2.5 pr-4 ${active ? 'bg-brass-soft/60' : 'group-hover:bg-wash'}`}
                          title={`${g.mainGroup} · ${m.label}: ${m.format(v)}`}>
                          <Bar value={v} max={maxes[i]} label={m.format(v)} active={active} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <Commentary lines={commentary} />
    </section>
  );
}
