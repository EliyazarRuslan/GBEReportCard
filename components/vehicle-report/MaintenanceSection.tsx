import { MetricCard, MetricGrid } from '../MetricCard';
import { ReportSection } from '../ReportSection';
import { formatDate } from '../../lib/format';
import type { OutstandingJob, VehicleMaintenance } from './types';

function OutstandingJobsTable({ jobs }: { jobs: OutstandingJob[] }) {
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold text-ink-2 mb-2">Outstanding Jobs</h4>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-rule">
              <th className="text-left py-2 px-2 text-ink-3 font-medium">WO #</th>
              <th className="text-left py-2 px-2 text-ink-3 font-medium">Description</th>
              <th className="text-left py-2 px-2 text-ink-3 font-medium">Type</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map(job => (
              <tr key={job.wonum} className="border-b border-rule-soft">
                <td className="py-2 px-2 num">{job.wonum}</td>
                <td className="py-2 px-2 text-ink-2">{job.description}</td>
                <td className="py-2 px-2">{job.worktype}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MaintenanceSection({ maintenance }: { maintenance: VehicleMaintenance }) {
  return (
    <ReportSection title="Section B — Vehicle Maintenance">
      <MetricGrid cols={4}>
        <MetricCard label="Services" value={maintenance.serviceCount} variant="default" />
        <MetricCard label="Last Service" value={formatDate(maintenance.lastServiceDate)} variant="default" />
        <MetricCard label="Repairs" value={maintenance.repairCount} variant="default" />
        <MetricCard label="Last Repair" value={formatDate(maintenance.lastRepairDate)} variant="default" />
      </MetricGrid>
      {maintenance.outstandingJobs.length > 0 && <OutstandingJobsTable jobs={maintenance.outstandingJobs} />}
    </ReportSection>
  );
}
