import { formatPct } from '../../lib/format';
import { MetricCard, MetricGrid } from '../MetricCard';
import { ReportSection } from '../ReportSection';
import type { VehicleParameters } from './types';

type Variant = 'success' | 'warning' | 'danger';

/** Downtime thresholds per year of report period (were 12 / 25 days per 6 months). */
const DOWNTIME_WARN_PER_YEAR = 24;
const DOWNTIME_DANGER_PER_YEAR = 50;

function thresholdVariant(value: number, warnAbove: number, dangerAbove: number): Variant {
  if (value > dangerAbove) return 'danger';
  if (value > warnAbove) return 'warning';
  return 'success';
}

export function PerformanceSection({ parameters, periodDays }: { parameters: VehicleParameters; periodDays: number }) {
  const scale = periodDays / 365;
  const uptimePct = Math.max(0, ((periodDays - parameters.downtimeDays) / periodDays) * 100);
  const downtimeVariant = thresholdVariant(parameters.downtimeDays, DOWNTIME_WARN_PER_YEAR * scale, DOWNTIME_DANGER_PER_YEAR * scale);
  return (
    <ReportSection title="Section A — Performance Parameters" badge={`${periodDays}-day period`}>
      <MetricGrid cols={6}>
        <MetricCard label="Uptime" value={formatPct(uptimePct)} subtitle={`${periodDays} days less downtime`} variant={downtimeVariant} />
        <MetricCard label="Downtime (days)" value={parameters.downtimeDays} variant={downtimeVariant} />
        <MetricCard label="Comeback Jobs" value={parameters.cbjCount} variant={thresholdVariant(parameters.cbjCount, 0, 3)} />
        <MetricCard label="Breakdown" value={parameters.breakdownCount} variant={thresholdVariant(parameters.breakdownCount, 0, 3)} />
        <MetricCard label="Warranty Repairs" value={parameters.warrantyRepairCount} variant="default" />
        <MetricCard label="Avg Service Wait (hrs)" value={parameters.avgWaitingHours} variant={thresholdVariant(parameters.avgWaitingHours, 48, 120)} />
      </MetricGrid>
    </ReportSection>
  );
}
