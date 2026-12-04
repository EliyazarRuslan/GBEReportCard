'use client';

import Link from 'next/link';
import { Fragment, useState } from 'react';
import { vehicleCommentary } from '../../lib/portfolio/commentary';
import type { SortKey, SortState } from '../../lib/portfolio/filter';
import { METRICS, type VehicleScore } from '../../lib/portfolio/indicators';
import type { VehicleKpi } from '../../lib/portfolio/types';
import { CommentList } from './Commentary';
import { BAND_META } from './bandMeta';
import { VEHICLE_COLUMNS } from './vehicleColumns';

const SCOPE_TEXT = { 'group-contract': 'same group and contract', group: 'same main group', portfolio: 'whole portfolio' } as const;

function SortHeader({ label, title, align, active, dir, onSort }: {
  label: string; title?: string; align: 'left' | 'right'; active: boolean; dir: 'asc' | 'desc'; onSort: () => void;
}) {
  return (
    <button type="button" onClick={onSort} title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap ${align === 'right' ? 'flex-row-reverse' : ''} ${active ? 'text-ink' : 'hover:text-ink'}`}>
      <span className={title ? 'definition' : ''}>{label}</span>
      <span className={`text-[9px] ${active ? 'text-brass-text' : 'text-transparent'}`} aria-hidden>{dir === 'asc' ? '▲' : '▼'}</span>
    </button>
  );
}

function Expansion({ row, score, asOf, colSpan }: { row: VehicleKpi; score: VehicleScore; asOf: Date; colSpan: number }) {
  const lines = vehicleCommentary(row, score, asOf);
  return (
    <tr className="bg-wash">
      <td colSpan={colSpan} className="border-b border-rule px-4 py-5 sm:px-6">
        {/* Sticky + capped width keeps the panel in view while the wide table scrolls sideways. */}
        <div className="sticky left-6 grid max-w-[min(1200px,calc(100vw-140px))] gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-start">
          <div>
            <p className="caption">Commentary</p>
            <div className="mt-2"><CommentList lines={lines} dense /></div>
          </div>
          <div>
            <p className="caption">Against {score.peer.count} peers · {score.peer.label}</p>
            <p className="mt-0.5 text-xs text-ink-3">Peer set: {SCOPE_TEXT[score.peer.scope]}</p>
            <dl className="mt-3 space-y-2">
              {METRICS.map(m => {
                const ms = score.metrics[m.key];
                return (
                  <div key={m.key} className="grid grid-cols-[96px_minmax(0,1fr)_36px] items-center gap-3 text-[13px]">
                    <dt className="text-ink-2">{m.label}</dt>
                    <dd className="relative h-[3px] rounded-full bg-rule-soft" aria-hidden={!ms}>
                      {ms && <span className="absolute -top-[3px] size-[9px] -translate-x-1/2 rounded-full bg-steel ring-2 ring-wash" style={{ left: `${ms.score * 100}%` }} />}
                    </dd>
                    <dd className="num text-right text-ink-3">{ms ? Math.round(ms.score * 100) : '—'}</dd>
                  </div>
                );
              })}
            </dl>
            <p className="mt-2 text-xs text-ink-3">Percentile among peers; 100 = best.</p>
          </div>
          <Link href={`/vehicle/${encodeURIComponent(row.assetnum)}`}
            className="inline-flex min-h-9 items-center gap-2 self-start rounded-[var(--radius-control)] bg-brass px-3.5 text-[13px] font-semibold text-white hover:bg-brass-hover">
            Open report card <span aria-hidden>→</span>
          </Link>
        </div>
      </td>
    </tr>
  );
}

interface VehicleTableProps {
  rows: readonly VehicleKpi[];
  offset: number;
  scores: ReadonlyMap<string, VehicleScore>;
  sort: SortState;
  onSort: (key: SortKey) => void;
  asOf: Date;
}

export function VehicleTable({ rows, offset, scores, sort, onSort, asOf }: VehicleTableProps) {
  const [open, setOpen] = useState<string | null>(null);
  const colSpan = VEHICLE_COLUMNS.length + 2;
  const th = 'sticky top-0 z-10 border-b border-rule bg-sheet-muted px-3 py-2.5 text-xs font-medium text-ink-3';

  return (
    <div className="relative max-h-[72vh] overflow-auto overscroll-contain">
      <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left text-[13px] text-ink-2">
        <caption className="sr-only">Vehicles with performance indicators. Select a vehicle to see its commentary.</caption>
        <thead>
          <tr>
            <th scope="col" className={`${th} left-0 z-20 w-12 text-right`}>S/No.</th>
            <th scope="col" className={`${th} left-12 z-20 min-w-[150px] shadow-[1px_0_0_var(--color-rule-soft)]`}>
              <SortHeader label="Vehicle" align="left" active={sort.key === 'vehicleNo'} dir={sort.dir} onSort={() => onSort('vehicleNo')} />
            </th>
            {VEHICLE_COLUMNS.map(c => (
              <th key={c.key} scope="col" className={`${th} ${c.align === 'right' ? 'text-right' : ''}`}
                aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                <SortHeader label={c.header} title={c.title} align={c.align} active={sort.key === c.key} dir={sort.dir} onSort={() => onSort(c.key)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const s = scores.get(r.assetnum);
            const expanded = open === r.assetnum;
            const td = `border-b border-rule-soft px-3 py-2.5 align-middle ${expanded ? 'bg-wash' : 'bg-sheet group-hover:bg-wash'}`;
            return (
              <Fragment key={r.assetnum}>
                <tr className="group">
                  <td className={`${td} sticky left-0 z-[5] num text-right text-xs text-ink-4`}>
                    <span className={`absolute inset-y-0 left-0 w-[3px] ${s ? BAND_META[s.band].dot : ''} ${s?.band === 'on-par' ? 'opacity-0' : ''}`} aria-hidden />
                    {offset + i + 1}
                  </td>
                  <th scope="row" className={`${td} sticky left-12 z-[5] font-normal shadow-[1px_0_0_var(--color-rule-soft)]`}>
                    <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.assetnum)}
                      className="group/btn flex items-center gap-2 text-left">
                      <span className={`text-[9px] text-ink-4 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} aria-hidden>▶</span>
                      <span>
                        <span className="block whitespace-nowrap font-semibold text-ink group-hover/btn:text-brass-text">{r.vehicleNo || r.assetnum}</span>
                        <span className="block whitespace-nowrap text-xs text-ink-3">{r.assetnum}</span>
                      </span>
                    </button>
                  </th>
                  {VEHICLE_COLUMNS.map(c => (
                    <td key={c.key} className={`${td} ${c.align === 'right' ? 'text-right' : ''} ${c.className ?? ''}`}>{c.render(r, s)}</td>
                  ))}
                </tr>
                {expanded && s && <Expansion row={r} score={s} asOf={asOf} colSpan={colSpan} />}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
