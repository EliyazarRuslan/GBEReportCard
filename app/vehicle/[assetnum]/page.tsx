'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { DateRangePicker } from '../../../components/DateRangePicker';
import { PdfDownloadLink, ReportError, ReportLoading } from '../../../components/ReportStates';
import { PerformanceSection } from '../../../components/vehicle-report/PerformanceSection';
import { MaintenanceSection } from '../../../components/vehicle-report/MaintenanceSection';
import { ScheduleSection } from '../../../components/vehicle-report/ScheduleSection';
import { EntitlementSection } from '../../../components/vehicle-report/EntitlementSection';
import { SpendingSection } from '../../../components/vehicle-report/SpendingSection';
import type { VehicleInfo, VehicleReport } from '../../../components/vehicle-report/types';
import { Chip, ContractBadge } from '../../../components/ui/primitives';
import { formatDate, formatTimestamp } from '../../../lib/format';
import { classifyModel, modelCodeOf, normalizeEuroClass } from '../../../lib/portfolio/groups';
import { periodDays } from '../../../lib/report-period';
import { useReport } from '../../../lib/use-report';

function VehicleHeader({ vehicle, pdfUrl }: { vehicle: VehicleInfo; pdfUrl: string }) {
  const euro = normalizeEuroClass(vehicle.engineClass);
  return (
    <header className="flex flex-wrap items-end justify-between gap-6">
      <div className="min-w-0">
        <Link href="/" className="text-[13px] font-medium text-brass-text hover:text-brass-deep">
          <span aria-hidden>←</span> Portfolio
        </Link>
        <h1 className="figure mt-2 text-[36px] font-semibold leading-[42px] text-ink">{vehicle.vehicleNo || vehicle.assetnum}</h1>
        <p className="mt-1 text-sm text-ink-2">{vehicle.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-3">
          <ContractBadge code={vehicle.salesType ?? ''} />
          <span>{classifyModel(vehicle.vehicleModel)}{vehicle.vehicleModel ? ` · ${modelCodeOf(vehicle.vehicleModel)}` : ''}</span>
          {euro && <Chip>{euro}</Chip>}
          <span className="num">Chassis {vehicle.assetnum}</span>
          <Link href={`/fleet/${encodeURIComponent(vehicle.pluspcustomer)}`} className="text-ink-2 hover:text-brass-text">{vehicle.customerName}</Link>
          {vehicle.agreement && (
            <span className="num">{vehicle.agreement} · {formatDate(vehicle.warrantyStart)} – {formatDate(vehicle.warrantyEnd)}</span>
          )}
        </div>
      </div>
      <PdfDownloadLink href={pdfUrl} label="Download PDF" />
    </header>
  );
}

export default function VehicleReportPage() {
  const { assetnum } = useParams<{ assetnum: string }>();
  const { report, error, isLoading, period, setPeriod, pdfUrl } =
    useReport<VehicleReport>(`/api/vehicle/${assetnum}`);

  if (isLoading) return <ReportLoading label="Loading the report card…" />;
  if (error || !report) return <ReportError message={error || 'Report not found'} />;

  return (
    <div className="space-y-6">
      <VehicleHeader vehicle={report.vehicle} pdfUrl={pdfUrl} />
      <div className="no-print border-y border-rule-soft py-3">
        <DateRangePicker period={period} onChange={setPeriod} />
      </div>
      <PerformanceSection parameters={report.parameters} periodDays={periodDays({ start: report.period.startDate, end: report.period.endDate })} />
      <MaintenanceSection maintenance={report.maintenance} />
      <ScheduleSection schedule={report.schedule} />
      <EntitlementSection entitlements={report.entitlements} />
      <SpendingSection spending={report.spending} />
      <p className="text-center text-xs text-ink-4">Report generated {formatTimestamp(report.generatedAt)}</p>
    </div>
  );
}
