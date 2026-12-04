'use client';

import { DateRangePicker } from '../DateRangePicker';
import { formatNumber, formatTimestamp } from '../../lib/format';
import type { PortfolioReport } from '../../lib/portfolio/types';
import type { ReportPeriod } from '../../lib/report-period';
import { Skeleton } from '../ui/primitives';

interface MastheadProps {
  report: PortfolioReport | undefined;
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  refreshing: boolean;
}

export function Masthead({ report, period, onPeriodChange, refreshing }: MastheadProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <p className="caption text-brass-text">Engineering Services · Warrantied fleet</p>
        <h1 className="figure mt-1 text-[34px] font-semibold leading-[40px] text-ink sm:text-[40px] sm:leading-[46px]">
          Customer Report Card
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3">
          {report ? (
            <>
              <span className="num">{formatNumber(report.vehicles.length)} vehicles on MCP, CMP or PMP</span>
              <span aria-hidden>·</span>
              <span className="num">{report.period.days} days</span>
              <span aria-hidden>·</span>
              <span>Maximo, as of {formatTimestamp(report.generatedAt)}</span>
            </>
          ) : (
            <Skeleton className="h-4 w-80" />
          )}
          {refreshing && <span className="text-brass-text" role="status">Updating…</span>}
        </div>
      </div>
      <div className="no-print">
        <DateRangePicker key={`${period.start.toISOString()}-${period.end.toISOString()}`} period={period} onChange={onPeriodChange} />
      </div>
    </header>
  );
}
