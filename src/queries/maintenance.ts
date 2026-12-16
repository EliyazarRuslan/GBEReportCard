import { summarizeVisits, type PeriodWorkOrder } from '../workshop';
import { ELIGIBLE_VISIT } from './visits';
import { query, sql } from '../db';
import { config } from '../config';

export interface MaintenanceData {
  serviceCount: number;
  lastServiceDate: Date | null;
  visitCount: number;
  lastVisitDate: Date | null;
  outstandingJobs: OutstandingJob[];
  outstandingRecalls: OutstandingRecall[];
}

export interface OutstandingJob {
  wonum: string;
  description: string;
  status: string;
  reportdate: Date | null;
  worktype: string;
}

export interface OutstandingRecall {
  recallnumber: string;
  campaigncode: string;
  campaignstatus: string;
  gb_vehiclemodel: string;
}

const COMPLETED_STATUSES = "('CLOSED','CAN','JOBCOMPLETED','WORKCOMPLETED','COMP')";

type VehicleParams = NonNullable<Parameters<typeof query>[1]>;

async function getRecalls(params: VehicleParams): Promise<OutstandingRecall[]> {
  try {
    return await query<OutstandingRecall>(`
      SELECT recallnumber, campaigncode, campaignstatus, ISNULL(gb_vehiclemodel, '') AS gb_vehiclemodel
      FROM gb_vehicle_recall
      WHERE siteid = @siteId
        AND assetnum = @assetnum
        AND ISNULL(campaignstatus, '') NOT IN ('COMP','CLOSED')
    `, params);
  } catch {
    // Table may not exist in all environments.
    return [];
  }
}

/** Section B: workshop visits and outstanding work. */
export async function getMaintenanceData(
  assetnum: string,
  startDate: Date,
  endDate: Date
): Promise<MaintenanceData> {
  const params = {
    siteId: { type: sql.VarChar, value: config.siteId },
    assetnum: { type: sql.VarChar, value: assetnum },
  };
  const periodWos = await query<PeriodWorkOrder>(`
    SELECT w.worktype, w.reportdate, w.actfinish, w.gb_mileagereading
    FROM workorder w
    WHERE w.siteid = @siteId AND w.assetnum = @assetnum AND ${ELIGIBLE_VISIT}
  `, {
    ...params,
    startDate: { type: sql.DateTime, value: startDate },
    endDate: { type: sql.DateTime, value: endDate },
  });

  const outstandingJobs = await query<OutstandingJob>(`
    SELECT TOP 20 wonum, description, status, reportdate, worktype
    FROM workorder
    WHERE siteid = @siteId
      AND assetnum = @assetnum
      AND status NOT IN ${COMPLETED_STATUSES}
    ORDER BY reportdate DESC
  `, params);

  return { ...summarizeVisits(periodWos), outstandingJobs, outstandingRecalls: await getRecalls(params) };
}
