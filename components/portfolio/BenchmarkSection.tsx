'use client';

import { useState, type ReactNode } from 'react';
import { downloadCsv } from '../../lib/csv';
import {
  formatCostPerKm, formatDecimal, formatHours, formatMoneyWhole, formatNumber, formatPct,
} from '../../lib/format';
import type { Benchmark, BenchmarkStats, GroupBenchmark } from '../../lib/portfolio/benchmark';
import { benchmarkCsv } from '../../lib/portfolio/export';
import type { PortfolioReport } from '../../lib/portfolio/types';
import { Segmented } from '../ui/Segmented';
import { Button, Chip, ContractBadge, DownloadIcon, SectionHeading } from '../ui/primitives';

type MoneyMode = 'per-vehicle' | 'total';
type Better = 'higher' | 'lower';

interface Column {
  key: string;
  header: string;
  title?: string;
  value: (s: BenchmarkStats, mode: MoneyMode) => number | null;
  format: (v: number | null) => string;
  better?: Better;
  /** Absolute gap that is "in line" (uptime points); otherwise relative 15%. */
  tolerance?: number;
}

const COLUMNS: readonly Column[] = [
  { key: 'uptime', header: 'Uptime', title: 'Mean uptime per vehicle (period days less downtime)', value: s => s.uptimePct, format: v => formatPct(v), better: 'higher', tolerance: 0.5 },
  { key: 'healthIndex', header: 'Health index', title: 'Average vehicle health index out of 100', value: s => s.healthIndex, format: v => formatDecimal(v), better: 'higher', tolerance: 0.5 },
  { key: 'cbj', header: 'Comeback', title: 'Comeback jobs per vehicle', value: s => s.comebackPerVehicle, format: v => formatDecimal(v, 2), better: 'lower' },
  { key: 'wait', header: 'Avg wait', title: 'Average service waiting time, weighted by ticket', value: s => s.avgWaitHours, format: v => formatHours(v), better: 'lower' },
  { key: 'services', header: 'Services', title: 'Services per vehicle', value: s => s.servicesPerVehicle, format: v => formatDecimal(v) },
  { key: 'visits', header: 'Visits / vehicle', title: 'Visits per vehicle', value: s => s.visitsPerVehicle, format: v => formatDecimal(v), better: 'lower' },
  { key: 'total', header: 'Total cost', value: (s, m) => (m === 'total' ? s.totalCost : s.costPerVehicle), format: v => formatMoneyWhole(v) },
  { key: 'contract', header: 'Contract billing', value: (s, m) => (m === 'total' ? s.contractBilling : s.contractPerVehicle), format: v => formatMoneyWhole(v) },
  { key: 'chargeable', header: 'Chargeable', value: (s, m) => (m === 'total' ? s.chargeableBilling : s.chargeablePerVehicle), format: v => formatMoneyWhole(v) },
  { key: 'costkm', header: 'Cost/km', title: 'Billing divided by extrapolated period distance for vehicles with usable mileage', value: s => s.costPerKm, format: v => formatCostPerKm(v), better: 'lower' },
];

/** Better / worse than the portfolio by a material margin: arrow + colour + text. */
function Compared({ col, value, base, children }: { col: Column; value: number | null; base: number | null; children: ReactNode }) {
  if (!col.better || value === null || base === null || base === 0) return <>{children}</>;
  const gap = col.tolerance !== undefined ? value - base : (value - base) / Math.abs(base);
  const limit = col.tolerance ?? 0.15;
  if (Math.abs(gap) < limit) return <>{children}</>;
  const good = (gap > 0) === (col.better === 'higher');
  return (
    <span className={`inline-flex items-center gap-1 ${good ? 'text-good' : 'text-bad'}`}
      title={`${good ? 'Better' : 'Worse'} than the portfolio (${col.format(base)})`}>
      <span className="text-[8px]" aria-hidden>{gap > 0 ? '▲' : '▼'}</span>
      {children}
      <span className="sr-only">({good ? 'better' : 'worse'} than portfolio)</span>
    </span>
  );
}

function Cells({ stats, base, mode, strong }: { stats: BenchmarkStats; base: BenchmarkStats; mode: MoneyMode; strong?: boolean }) {
  return (
    <>
      <td className={`num px-3 py-2.5 text-right ${strong ? 'font-semibold text-ink' : ''}`}>{formatNumber(stats.vehicles)}</td>
      {COLUMNS.map(c => {
        const v = c.value(stats, mode);
        return (
          <td key={c.key} className={`num whitespace-nowrap px-3 py-2.5 text-right ${strong ? 'font-semibold text-ink' : ''}`}>
            <Compared col={c} value={v} base={c.value(base, mode)}>{c.format(v)}</Compared>
          </td>
        );
      })}
    </>
  );
}

interface BenchmarkSectionProps {
  benchmark: Benchmark;
  portfolio: BenchmarkStats;
  filtered: boolean;
  report: PortfolioReport;
}

function BenchmarkHeader() {
  const th = 'border-b border-rule bg-sheet-muted px-3 py-2.5 text-xs font-medium text-ink-3';
  return (
    <thead>
      <tr>
        <th scope="col" className={th}>Main group</th>
        <th scope="col" className={th}>Contract</th>
        <th scope="col" className={`${th} text-right`}>Vehicles</th>
        {COLUMNS.map(c => (
          <th key={c.key} scope="col" className={`${th} whitespace-nowrap text-right`} title={c.title}>
            <span className={c.title ? 'definition' : ''}>{c.header}</span>
          </th>
        ))}
      </tr>
    </thead>
  );
}

function GroupRows({ group: g, portfolio, mode }: {
  group: GroupBenchmark; portfolio: BenchmarkStats; mode: MoneyMode;
}) {
  return (
    <tbody className="[&>tr>*]:border-b [&>tr>*]:border-rule-soft">
      <tr className="bg-wash">
        <th scope="rowgroup" rowSpan={g.byContract.length + 1} className="border-r border-rule-soft bg-sheet px-3 py-2.5 align-top">
          <span className="figure block text-[15px] font-semibold text-ink">{g.mainGroup}</span>
        </th>
        <th scope="row" className="px-3 py-2.5 text-xs font-semibold text-ink">All contracts</th>
        <Cells stats={g.total} base={portfolio} mode={mode} strong />
      </tr>
      {g.byContract.map(c => (
        <tr key={c.contract || 'none'} className="hover:bg-wash">
          <th scope="row" className="px-3 py-2.5 font-normal"><ContractBadge code={c.contract} /></th>
          <Cells stats={c.stats} base={portfolio} mode={mode} />
        </tr>
      ))}
    </tbody>
  );
}

export function BenchmarkSection({ benchmark, portfolio, filtered, report }: BenchmarkSectionProps) {
  const [mode, setMode] = useState<MoneyMode>('per-vehicle');
  const exportCsv = () => downloadCsv(`customer-report-card_benchmark_${report.period.endDate.slice(0, 10)}.csv`, benchmarkCsv(benchmark));

  return (
    <section aria-labelledby="benchmark-heading" className="sheet overflow-hidden">
      <div className="px-5 pb-4 pt-5 sm:px-6">
        <SectionHeading
          id="benchmark-heading"
          index="02"
          title="Benchmark data"
          meta={<>Main group × contract type · ▲▼ marks a material gap to the whole portfolio{filtered && <> · <Chip tone="neutral" title="Benchmark rows reflect the filters applied above; arrows still compare with the whole portfolio.">Filtered view</Chip></>}</>}
          aside={(
            <>
              <Segmented<MoneyMode> label="Money columns" value={mode}
                options={[{ value: 'per-vehicle', label: 'Per vehicle' }, { value: 'total', label: 'Totals' }]} onChange={setMode} />
              <Button onClick={exportCsv} title="Download the benchmark as CSV"><DownloadIcon />Export</Button>
            </>
          )}
        />
      </div>
      <div className="relative overflow-x-auto border-t border-rule">
        <table className="w-full min-w-[1200px] border-separate border-spacing-0 text-left text-[13px] text-ink-2">
          <caption className="sr-only">Benchmark by main group and contract type</caption>
          <BenchmarkHeader />
          {benchmark.groups.map(group => (
            <GroupRows key={group.mainGroup} group={group} portfolio={portfolio} mode={mode} />
          ))}
          <tfoot>
            <tr className="bg-sheet-muted">
              <th scope="row" colSpan={2} className="border-t-2 border-double border-rule px-3 py-3 text-left">
                <span className="figure text-[15px] font-semibold text-ink">{filtered ? 'Selection' : 'Portfolio'}</span>
              </th>
              <Cells stats={benchmark.portfolio} base={portfolio} mode={mode} strong />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
