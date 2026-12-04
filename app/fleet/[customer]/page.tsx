'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { DateRangePicker } from '../../../components/DateRangePicker';
import { PdfDownloadLink, ReportError, ReportLoading } from '../../../components/ReportStates';
import { FleetSummarySection } from '../../../components/fleet-report/FleetSummarySection';
import { AttentionSection } from '../../../components/fleet-report/AttentionSection';
import { VehicleBreakdownSection } from '../../../components/fleet-report/VehicleBreakdownSection';
import type { FleetReport } from '../../../components/fleet-report/types';
import { formatNumber, formatTimestamp } from '../../../lib/format';
import { useReport } from '../../../lib/use-report';

export default function FleetReportPage() {
  const { customer } = useParams<{ customer: string }>();
  const { report, error, isLoading, period, setPeriod, pdfUrl } =
    useReport<FleetReport>(`/api/fleet/${customer}`);

  if (isLoading) return <ReportLoading label="Loading the fleet report…" />;
  if (error || !report) return <ReportError message={error || 'Report not found'} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <Link href="/fleet" className="text-[13px] font-medium text-brass-text hover:text-brass-deep">
            <span aria-hidden>←</span> Fleet customers
          </Link>
          <h1 className="figure mt-2 text-[36px] font-semibold leading-[42px] text-ink">{report.customerName}</h1>
          <p className="num mt-1 text-sm text-ink-3">
            {report.customer} · {formatNumber(report.vehicleCount)} {report.vehicleCount === 1 ? 'vehicle' : 'vehicles'}
          </p>
        </div>
        <PdfDownloadLink href={pdfUrl} label="Download fleet PDF" />
      </header>
      <div className="no-print border-y border-rule-soft py-3">
        <DateRangePicker period={period} onChange={setPeriod} />
      </div>
      <FleetSummarySection summary={report.summary} />
      <AttentionSection summary={report.summary} />
      <VehicleBreakdownSection vehicles={report.vehicles} />
      <p className="text-center text-xs text-ink-4">
        Report generated {formatTimestamp(report.generatedAt)}
      </p>
    </div>
  );
}
