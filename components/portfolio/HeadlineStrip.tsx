import type { ReactNode } from 'react';
import {
  formatCostPerKm, formatDate, formatDecimal, formatMonthYear, formatHours, formatMoneyCompact, formatNumber, formatPct,
} from '../../lib/format';
import type { BenchmarkStats } from '../../lib/portfolio/benchmark';
import { CONTRACT_LABEL, CONTRACT_ORDER } from '../../lib/portfolio/groups';
import type { PortfolioReport, VehicleKpi } from '../../lib/portfolio/types';
import { Chip, Skeleton } from '../ui/primitives';

type Sentiment = 'higher-better' | 'lower-better';

/** ▲▼ chip against the whole portfolio — only shown when a filter gives a real baseline (§14.6). */
function Delta({ value, base, sentiment, unit }: {
  value: number | null; base: number | null; sentiment: Sentiment; unit: 'pts' | 'pct';
}) {
  if (value === null || base === null) return null;
  const diff = unit === 'pts' ? value - base : base !== 0 ? ((value - base) / Math.abs(base)) * 100 : 0;
  const flat = Math.abs(diff) < (unit === 'pts' ? 0.1 : 1);
  const up = diff > 0;
  const good = flat ? null : (up === (sentiment === 'higher-better'));
  const tone = good === null
    ? 'bg-wash text-ink-3 ring-rule'
    : good ? 'bg-good-bg text-good ring-good-ring' : 'bg-bad-bg text-bad ring-bad-ring';
  const text = unit === 'pts' ? `${Math.abs(diff).toFixed(1)} pts` : `${Math.round(Math.abs(diff))}%`;
  return (
    <span className={`num inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}>
      <span className="text-[9px]" aria-hidden>{flat ? '→' : up ? '▲' : '▼'}</span>
      {flat ? 'flat' : text}
      <span className="sr-only"> versus whole portfolio</span>
    </span>
  );
}

function Tile({ label, title, value, delta, footer, hero = false }: {
  label: string; title?: string; value: ReactNode; delta?: ReactNode; footer?: ReactNode; hero?: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-col justify-between gap-3 px-3 py-5 sm:px-5 2xl:px-3 ${hero ? '2xl:pr-8' : ''}`}>
      <p className={`caption ${title ? 'definition' : ''}`} title={title}>{label}</p>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`figure whitespace-nowrap font-semibold text-ink ${hero ? 'text-[34px] leading-10 lg:text-[42px] 2xl:text-[56px] 2xl:leading-[56px]' : 'text-[22px] leading-8 lg:text-[28px] 2xl:text-[24px]'}`}>
          {value}
        </span>
        {delta}
      </div>
      <div className="min-h-4 text-xs text-ink-3">{footer}</div>
    </div>
  );
}

function contractMixText(rows: readonly VehicleKpi[]): string {
  return CONTRACT_ORDER
    .map(c => [CONTRACT_LABEL[c], rows.filter(r => r.contract === c).length] as const)
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${formatNumber(n)}`)
    .join(' · ');
}

interface HeadlineStripProps {
  stats: BenchmarkStats;
  baseline: BenchmarkStats | null;
  report: PortfolioReport;
  contractMix: readonly VehicleKpi[];
}

function WorkshopTiles({ stats, baseline: b, report }: HeadlineStripProps) {
  const lastCbj = report.dataNotes.lastComebackCoded;
  const cbjStale = !lastCbj || new Date(lastCbj) < new Date(report.period.startDate);
  return (
    <>
      <Tile
        label="Cost per km"
        title="Billing divided by extrapolated period distance. Check-in readings must be over 100 km and at least a day apart."
        value={formatCostPerKm(stats.costPerKm)}
        delta={b && <Delta value={stats.costPerKm} base={b.costPerKm} sentiment="lower-better" unit="pct" />}
        footer={<span className="num">{formatNumber(stats.vehiclesWithKm)} vehicles with mileage</span>}
      />
      <Tile
        label="Visits per vehicle"
        value={formatDecimal(stats.visitsPerVehicle)}
        delta={b && <Delta value={stats.visitsPerVehicle} base={b.visitsPerVehicle} sentiment="lower-better" unit="pct" />}
        footer={`Services ${formatDecimal(stats.servicesPerVehicle)} per vehicle`}
      />
      <Tile
        label="Service wait"
        title="Queue ticket created to CSA attended, weighted by ticket."
        value={formatHours(stats.avgWaitHours)}
        delta={b && <Delta value={stats.avgWaitHours} base={b.avgWaitHours} sentiment="lower-better" unit="pct" />}
        footer={<span className="num">{formatNumber(stats.waitTickets)} queue tickets</span>}
      />
      <Tile
        label="Comeback jobs"
        value={<span className="num">{formatNumber(stats.comebackJobs)}</span>}
        footer={cbjStale ? (
          <Chip tone="warn" title={lastCbj
            ? `The last confirmed comeback was on ${formatDate(lastCbj)}, before this period started, so zero here may mean comebacks are not being confirmed in Maximo.`
            : 'No comeback has ever been confirmed in Maximo, so comebacks are not being recorded.'}>
            {lastCbj ? `Last confirmed ${formatMonthYear(lastCbj)}` : 'Not recorded'}
          </Chip>
        ) : `${formatDecimal(stats.comebackPerVehicle, 2)} per vehicle`}
      />
    </>
  );
}

/** The one KPI strip (§14.1): fleet uptime is the decision number, leftmost. */
export function HeadlineStrip(props: HeadlineStripProps) {
  const { stats, baseline: b, contractMix } = props;

  return (
    <section aria-label="Headline figures" className="sheet grid grid-cols-2 divide-rule-soft overflow-hidden md:grid-cols-4 2xl:grid-cols-[1.6fr_repeat(7,minmax(0,1fr))] 2xl:divide-x [&>*]:border-rule-soft max-2xl:[&>*]:border-b">
      <div className="min-w-0 bg-wash">
        <Tile
          hero
          label="Fleet uptime"
          title="Period days less workshop downtime days, averaged per vehicle. Downtime runs from WO registration to workshop completion; Sundays and public holidays count as 0, Saturdays as half."
          value={formatPct(stats.uptimePct)}
          delta={b && <Delta value={stats.uptimePct} base={b.uptimePct} sentiment="higher-better" unit="pts" />}
          footer={<span className="num">{formatDecimal(stats.downtimeDaysPerVehicle)} downtime days per vehicle</span>}
        />
      </div>
      <Tile
        label="Health index"
        title="Mean of the vehicle health indices in this selection."
        value={formatDecimal(stats.healthIndex)}
        delta={b && <Delta value={stats.healthIndex} base={b.healthIndex} sentiment="higher-better" unit="pts" />}
        footer="Out of 100"
      />
      <Tile
        label="Vehicles"
        value={<span className="num">{formatNumber(stats.vehicles)}</span>}
        footer={contractMixText(contractMix)}
      />
      <Tile
        label="Billing"
        title="Contract billing plus chargeable (customer-invoiced) work-order billing in the period."
        value={formatMoneyCompact(stats.totalCost)}
        footer={`Contract ${formatMoneyCompact(stats.contractBilling)} · Chargeable ${formatMoneyCompact(stats.chargeableBilling)}`}
      />
      <WorkshopTiles {...props} />
    </section>
  );
}

const TILE_COUNT = 8;

export function HeadlineStripSkeleton() {
  return (
    <div className="sheet grid grid-cols-2 gap-6 px-5 py-6 md:grid-cols-4 2xl:grid-cols-8" aria-busy="true" aria-label="Loading headline figures">
      {Array.from({ length: TILE_COUNT }, (_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className={i === 0 ? 'h-14 w-32' : 'h-8 w-24'} />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
      <p className="col-span-full text-center text-[13px] text-ink-3" role="status">
        Reading the whole warrantied fleet from Maximo…
      </p>
    </div>
  );
}
