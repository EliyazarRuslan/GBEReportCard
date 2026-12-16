'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadCsv } from '../../lib/csv';
import { formatNumber } from '../../lib/format';
import { isFiltered, sortRows, type PortfolioFilters, type SortKey, type SortState } from '../../lib/portfolio/filter';
import { CONTRACT_LABEL, CONTRACT_ORDER, EURO_CLASSES, MAIN_GROUPS } from '../../lib/portfolio/groups';
import { vehiclesCsv } from '../../lib/portfolio/export';
import type { VehicleScore } from '../../lib/portfolio/indicators';
import type { MainGroup, PortfolioReport, VehicleKpi } from '../../lib/portfolio/types';
import { paginate } from '../../lib/paging';
import { Pager } from '../ui/Pager';
import { Segmented } from '../ui/Segmented';
import { Button, DownloadIcon, SectionHeading } from '../ui/primitives';
import { VehicleTable } from './VehicleTable';

const DEFAULT_PAGE_SIZE = 50;

/** Measures where a lower value is better start sorted ascending. */
const ASC_FIRST: readonly SortKey[] = ['vehicleNo', 'customerName', 'mainGroup', 'contract', 'contractEnd', 'comebackJobs', 'avgWaitHours', 'visits', 'costPerKm'];

/** Uncontrolled + debounced; remounted (key) when the URL value changes from outside, e.g. Clear filters. */
function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">Search vehicles</span>
      <svg className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden>
        <circle cx="11" cy="11" r="6.5" /><path strokeLinecap="round" d="m20 20-4-4" />
      </svg>
      <input type="search" defaultValue={value} placeholder="Vehicle, chassis, customer, agreement"
        onChange={e => {
          const next = e.target.value;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => onChange(next), 250);
        }}
        className="min-h-9 w-full rounded-[var(--radius-control)] border border-rule bg-sheet pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-4 hover:border-brass focus:border-brass focus:outline-none" />
    </label>
  );
}

interface VehicleSectionProps {
  rows: readonly VehicleKpi[];
  total: number;
  scores: ReadonlyMap<string, VehicleScore>;
  filters: PortfolioFilters;
  onFiltersChange: (patch: Partial<PortfolioFilters>) => void;
  onClear: () => void;
  report: PortfolioReport;
}

type VehicleControlsProps = Pick<VehicleSectionProps, 'rows' | 'total' | 'filters' | 'onFiltersChange'> & {
  exportCsv: () => void;
  clearAll: () => void;
  clearGen: number;
};

function VehicleControls({ rows, total, filters, onFiltersChange, exportCsv, clearAll, clearGen }: VehicleControlsProps) {
  return (
    <div className="space-y-4 px-5 pb-4 pt-5 sm:px-6">
      <SectionHeading
        id="vehicles-heading"
        index="01"
        title="List of vehicles with performance indicators"
        meta={<span className="num">{formatNumber(rows.length)} of {formatNumber(total)} vehicles · worst performers first</span>}
        aside={<Button onClick={exportCsv} title="Download the filtered list as CSV"><DownloadIcon />Export · {formatNumber(rows.length)} rows</Button>}
      />
      <div className="no-print flex flex-wrap items-center gap-2">
        <SearchBox key={clearGen} value={filters.search} onChange={search => onFiltersChange({ search })} />
        <label className="sr-only" htmlFor="group-filter">Main group</label>
        <select id="group-filter" value={filters.group} onChange={e => onFiltersChange({ group: e.target.value as MainGroup | 'all' })}
          className="min-h-9 rounded-[var(--radius-control)] border border-rule bg-sheet px-2.5 text-[13px] text-ink hover:border-brass">
          <option value="all">All main groups</option>
          {MAIN_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <Segmented label="Contract type" value={filters.contract}
          options={[{ value: 'all', label: 'All contracts' }, ...CONTRACT_ORDER.map(c => ({ value: c, label: CONTRACT_LABEL[c] }))]}
          onChange={contract => onFiltersChange({ contract })} />
        <Segmented label="Euro emission class" value={filters.euro}
          options={[{ value: 'all', label: 'All Euro' }, ...EURO_CLASSES.map(e => ({ value: e, label: e }))]}
          onChange={euro => onFiltersChange({ euro })} />
        <Segmented label="Performance indicator" value={filters.band}
          options={[{ value: 'all', label: 'All' }, { value: 'lagging', label: 'Lagging' }, { value: 'on-par', label: 'On par' }, { value: 'leading', label: 'Leading' }]}
          onChange={band => onFiltersChange({ band })} />
        {isFiltered(filters) && (
          <button type="button" onClick={clearAll} className="min-h-9 px-2 text-[13px] font-medium text-brass-text hover:text-brass-deep">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

export function VehicleSection({ rows, total, scores, filters, onFiltersChange, onClear, report }: VehicleSectionProps) {
  const [sort, setSort] = useState<SortState>({ key: 'score', dir: 'asc' });
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  // Bumped on Clear filters so the uncontrolled search box remounts empty.
  const [clearGen, setClearGen] = useState(0);
  const clearAll = () => { onClear(); setClearGen(g => g + 1); };
  // Page resets whenever the view changes: derived from a key, no effect needed.
  const viewKey = JSON.stringify([filters, sort, pageSize]);
  const [paging, setPaging] = useState({ viewKey, page: 0 });
  const page = paging.viewKey === viewKey ? paging.page : 0;
  const setPage = (next: number) => setPaging({ viewKey, page: next });
  const sorted = useMemo(() => sortRows(rows, sort, scores), [rows, sort, scores]);
  const slice = paginate(sorted, page, pageSize);
  const asOf = useMemo(() => new Date(report.period.endDate), [report.period.endDate]);

  const onSort = (key: SortKey) => setSort(s => (s.key === key
    ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
    : { key, dir: ASC_FIRST.includes(key) ? 'asc' : 'desc' }));

  const exportCsv = () => downloadCsv(
    `customer-report-card_vehicles_${report.period.endDate.slice(0, 10)}.csv`,
    vehiclesCsv(sorted, scores),
  );

  return (
    <section aria-labelledby="vehicles-heading" className="sheet overflow-hidden">
      <VehicleControls rows={rows} total={total} filters={filters} onFiltersChange={onFiltersChange}
        exportCsv={exportCsv} clearAll={clearAll} clearGen={clearGen} />
      {rows.length === 0 ? (
        <div className="border-t border-rule-soft px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">No vehicles match these filters</p>
          <p className="mt-1 text-sm text-ink-3">Widen the search or clear a filter.</p>
          <button type="button" onClick={clearAll} className="mt-4 min-h-9 rounded-[var(--radius-control)] border border-rule px-3.5 text-[13px] font-medium text-ink-2 hover:border-brass">Clear filters</button>
        </div>
      ) : (
        <>
          <div className="border-t border-rule">
            <VehicleTable rows={slice.rows} offset={slice.from - 1} scores={scores} sort={sort} onSort={onSort} asOf={asOf} />
          </div>
          <Pager slice={slice} pageSize={pageSize} onPage={setPage} onPageSize={setPageSize} noun="vehicles" />
        </>
      )}
    </section>
  );
}
