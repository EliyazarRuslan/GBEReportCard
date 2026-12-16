import { healthIndex } from '../../lib/portfolio/health-index';
import type { ReactNode } from 'react';
import {
  annualMileageLabel, NO_MILEAGE, formatCostPerKm, formatDecimal, formatHours, formatMoneyWhole, formatMonthYear, formatNumber, formatPct,
} from '../../lib/format';
import type { SortKey } from '../../lib/portfolio/filter';
import type { MetricKey, VehicleScore } from '../../lib/portfolio/indicators';
import type { VehicleKpi } from '../../lib/portfolio/types';
import { ContractBadge, Dash } from '../ui/primitives';
import { IndicatorBadge } from './IndicatorBadge';

export interface VehicleColumn {
  key: SortKey;
  header: string;
  title?: string;
  align: 'left' | 'right';
  className?: string;
  render: (r: VehicleKpi, s: VehicleScore | undefined) => ReactNode;
}

/** Bottom 20% of peers on this measure: a marker, colour plus shape plus text. */
function Weak({ score, metric, children }: { score: VehicleScore | undefined; metric: MetricKey; children: ReactNode }) {
  const m = score?.metrics[metric];
  if (m?.flag !== 'weak') return <>{children}</>;
  return (
    <span className="inline-flex items-center gap-1.5 text-bad" title="Bottom 20% of peers on this measure">
      <span className="text-[8px]" aria-hidden>▲</span>
      <span className="font-semibold">{children}</span>
      <span className="sr-only">(bottom 20% of peers)</span>
    </span>
  );
}

const money = (v: number) => (v === 0 ? <Dash /> : formatMoneyWhole(v));

function HealthCell({ row }: { row: VehicleKpi }) {
  const { index, measures } = healthIndex(row);
  const scores = measures.map(m => `${m.label} ${m.score ?? 'skipped'}`).join(' · ');
  return (
    <span className="definition num font-semibold text-ink" title={scores}>
      {formatDecimal(index)}<span className="sr-only"> out of 100. {scores}</span>
    </span>
  );
}

export const VEHICLE_COLUMNS: readonly VehicleColumn[] = [
  {
    key: 'customerName', header: 'Customer', align: 'left', className: 'min-w-[200px] max-w-[260px]',
    render: r => (
      <span className="block min-w-0">
        <span className="block truncate text-ink" title={r.customerName}>{r.customerName || r.customer}</span>
        <span className="block text-xs text-ink-3">{r.customer}</span>
      </span>
    ),
  },
  {
    key: 'mainGroup', header: 'Main group', align: 'left', className: 'min-w-[130px]',
    render: r => (
      <span className="block">
        <span className="block whitespace-nowrap text-ink">{r.mainGroup}</span>
        <span className="block whitespace-nowrap text-xs text-ink-3">{r.modelCode || '—'}{r.euroClass ? ` · ${r.euroClass}` : ''}</span>
      </span>
    ),
  },
  { key: 'contract', header: 'Contract', align: 'left', render: r => <ContractBadge code={r.contract} /> },
  {
    key: 'contractEnd', header: 'Contract period', title: 'Contract start and end date', align: 'left', className: 'min-w-[132px]',
    render: r => (
      <span className="num whitespace-nowrap text-[13px] text-ink-2">
        {formatMonthYear(r.contractStart)} <span className="text-ink-4">–</span> {formatMonthYear(r.contractEnd)}
      </span>
    ),
  },
  {
    key: 'uptimePct', header: 'Uptime', title: 'Period days less downtime days', align: 'right',
    render: (r, s) => (
      <span className="block">
        <Weak score={s} metric="uptimePct"><span className="num">{formatPct(r.uptimePct)}</span></Weak>
        <span className="num block whitespace-nowrap text-xs text-ink-3">{formatDecimal(r.downtimeDays)} d down</span>
      </span>
    ),
  },
  {
    key: 'comebackJobs', header: 'Comeback', title: 'Comeback jobs (confirmed in Maximo)', align: 'right',
    render: (r, s) => <Weak score={s} metric="comebackJobs"><span className="num">{r.comebackJobs || <Dash />}</span></Weak>,
  },
  {
    key: 'avgWaitHours', header: 'Avg wait', title: 'Average service waiting time: queue ticket to CSA attended', align: 'right',
    render: (r, s) => (r.waitTickets === 0 ? <Dash /> : (
      <span className="block">
        <Weak score={s} metric="avgWaitHours"><span className="num">{formatHours(r.avgWaitHours)}</span></Weak>
        <span className="num block text-xs text-ink-3">{formatNumber(r.waitTickets)} tickets</span>
      </span>
    )),
  },
  { key: 'services', header: 'Services', align: 'right', render: r => <span className="num">{r.services || <Dash />}</span> },
  {
    key: 'visits', header: 'Visits', title: 'Workshop stays including services, excluding recalls', align: 'right',
    render: (r, s) => <Weak score={s} metric="visits"><span className="num">{r.visits || <Dash />}</span></Weak>,
  },
  {
    key: 'totalCost', header: 'Total cost', title: 'Contract billing + chargeable billing', align: 'right',
    render: r => <span className="num font-semibold text-ink">{money(r.totalCost)}</span>,
  },
  { key: 'contractBilling', header: 'Contract billing', align: 'right', render: r => <span className="num">{money(r.contractBilling)}</span> },
  {
    key: 'chargeableBilling', header: 'Chargeable', title: 'Work-order billing invoiced to the customer', align: 'right',
    render: r => <span className="num">{money(r.chargeableBilling)}</span>,
  },
  {
    key: 'costPerKm', header: 'Cost/km', title: 'Billing divided by extrapolated period distance', align: 'right', className: 'min-w-[170px]',
    render: (r, s) => (r.costPerKm === null ? <span className="text-xs text-ink-4" title={NO_MILEAGE}>no km</span> : (
      <span className="block">
        <Weak score={s} metric="costPerKm"><span className="num">{formatCostPerKm(r.costPerKm)}</span></Weak>
        <span className="num block text-xs text-ink-3">{annualMileageLabel(r.kmPerYear)}</span>
      </span>
    )),
  },
  {
    key: 'score', header: 'Performance', title: 'Peer-ranked indicator, 0–100', align: 'left', className: 'min-w-[176px]',
    render: (_r, s) => <IndicatorBadge score={s} />,
  },
  {
    key: 'healthIndex', header: 'Health index', title: 'Weighted health score out of 100', align: 'right',
    render: r => <HealthCell row={r} />,
  },
];
