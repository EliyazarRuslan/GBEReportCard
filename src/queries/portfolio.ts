import { query, sql } from '../db';
import { config } from '../config';
import { WARRANTY_LINKS_CTE, type WarrantiedVehicle } from './vehicle-list';
import type { PeriodWorkOrder } from './maintenance';
import { CONFIRMED_COMEBACK } from './comeback';

/**
 * Set-based versions of the per-vehicle report queries, run once for the
 * whole warrantied fleet. Each mirrors its single-vehicle counterpart in
 * parameters.ts / maintenance.ts / spending.ts — same filters, same
 * definitions — so a vehicle's portfolio row equals its own report card.
 */

const FLEET_CTE = `
  WITH ${WARRANTY_LINKS_CTE},
  fleet AS (SELECT assetnum, @siteId AS siteid FROM ranked WHERE rn = 1)
`;

/** Materialize the fleet once per batch; later statements join #fleet. */
const FLEET_INTO_TEMP = `
  WITH ${WARRANTY_LINKS_CTE}
  SELECT assetnum INTO #fleet FROM ranked WHERE rn = 1;
  CREATE CLUSTERED INDEX ix_fleet ON #fleet (assetnum);
`;

type Params = Record<string, { type: sql.ISqlType | (() => sql.ISqlType); value: unknown }>;

function periodParams(startDate: Date, endDate: Date): Params {
  return {
    siteId: { type: sql.VarChar, value: config.siteId },
    startDate: { type: sql.DateTime, value: startDate },
    endDate: { type: sql.DateTime, value: endDate },
  };
}

export interface DowntimeIntervalRow {
  assetnum: string;
  regDate: Date;
  endDate: Date;
}

export interface CountRow {
  assetnum: string;
  cbj: number;
  breakdown: number;
}

export interface WaitRow {
  assetnum: string;
  avgHours: number;
  tickets: number;
}

export interface PeriodWoRow extends PeriodWorkOrder {
  assetnum: string;
}

export interface WoBillingRow {
  assetnum: string;
  labor: number;
  material: number;
  misc: number;
}

export interface ContractBillingRow {
  assetnum: string;
  total: number;
}

export interface MileageRow {
  assetnum: string;
  mileage: number;
}

export interface PortfolioRaw {
  vehicles: WarrantiedVehicle[];
  downtime: DowntimeIntervalRow[];
  counts: CountRow[];
  waits: WaitRow[];
  workorders: PeriodWoRow[];
  woBilling: WoBillingRow[];
  contractBilling: ContractBillingRow[];
  mileage: MileageRow[];
  /** Most recent confirmed comeback site-wide (any vehicle); null if none ever. */
  lastComebackCoded: Date | null;
}

/** Same rows as getWarrantiedVehicles (latest agreement per vehicle). */
function fleetVehicles(): Promise<WarrantiedVehicle[]> {
  return query<WarrantiedVehicle>(`
    WITH ${WARRANTY_LINKS_CTE}
    SELECT assetnum, vehicleNo, description, serialnum, pluspcustomer, customerName,
           agreement, salesType, warrantyStart, warrantyEnd, vehicleModel, engineClass
    FROM ranked
    WHERE rn = 1
    ORDER BY pluspcustomer, assetnum
  `, { siteId: { type: sql.VarChar, value: config.siteId } });
}

/** Workshop visits (REGISTERED → WKSPCOMPLETED) — see getVehicleParameters. */
function downtimeIntervals(p: Params): Promise<DowntimeIntervalRow[]> {
  return query<DowntimeIntervalRow>(`
    ${FLEET_CTE}
    SELECT
      w.assetnum,
      ws.changedate AS regDate,
      ISNULL(wksp.wkspDate, ISNULL(w.actfinish, w.statusdate)) AS endDate
    FROM fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = f.siteid
    JOIN wostatus ws ON ws.wonum = w.wonum AND ws.siteid = w.siteid AND ws.status = 'REGISTERED'
    OUTER APPLY (
      SELECT MAX(x.changedate) AS wkspDate
      FROM wostatus x
      WHERE x.wonum = w.wonum AND x.siteid = w.siteid AND x.status = 'WKSPCOMPLETED'
    ) wksp
    WHERE ws.changedate >= @startDate
      AND ws.changedate < @endDate
      AND ws.changedate IS NOT NULL
  `, p);
}

/**
 * Comeback and breakdown work orders reported in the period.
 * Comebacks: the CBJ work type was retired in Oct 2025; comebacks are now
 * raised as ordinary REPAIR/SERVICE WOs, flagged by Maximo (gb_iscbjprompt)
 * and confirmed by the workshop (gb_cbjisconfirmed). Only confirmed count.
 */
function eventCounts(p: Params): Promise<CountRow[]> {
  return query<CountRow>(`
    ${FLEET_CTE}
    SELECT
      w.assetnum,
      SUM(CASE WHEN ${CONFIRMED_COMEBACK} THEN 1 ELSE 0 END) AS cbj,
      SUM(CASE WHEN w.worktype = 'BREAKDOWN' THEN 1 ELSE 0 END) AS breakdown
    FROM fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = f.siteid
    WHERE (w.worktype = 'BREAKDOWN' OR ${CONFIRMED_COMEBACK})
      AND w.reportdate >= @startDate
      AND w.reportdate < @endDate
    GROUP BY w.assetnum
  `, p);
}

/** Queue-ticket wait (created → CSA attended), hours. */
function waitingTimes(p: Params): Promise<WaitRow[]> {
  return query<WaitRow>(`
    ${FLEET_CTE}
    SELECT
      w.assetnum,
      AVG(CAST(DATEDIFF(MINUTE, q.createdate, q.csa_attendedtime) AS FLOAT) / 60) AS avgHours,
      COUNT(*) AS tickets
    FROM fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = f.siteid
    JOIN gb_queuetkts q ON q.pmwonum = w.wonum AND q.siteid = w.siteid
    WHERE q.createdate >= @startDate
      AND q.createdate < @endDate
      AND q.createdate IS NOT NULL
      AND q.csa_attendedtime IS NOT NULL
      AND q.csa_attendedtime > q.createdate
    GROUP BY w.assetnum
  `, p);
}

/** Service / repair work actually performed in the period — see getMaintenanceData. */
function periodWorkOrders(p: Params): Promise<PeriodWoRow[]> {
  return query<PeriodWoRow>(`
    ${FLEET_CTE}
    SELECT w.assetnum, w.wonum, w.worktype, w.status, w.actfinish, w.gb_mileagereading, w.description
    FROM fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = f.siteid
    WHERE w.worktype IN ('SERVICE', 'REPAIR')
      AND w.status <> 'CAN'
      AND w.actfinish IS NOT NULL
      AND w.actfinish >= @startDate
      AND w.actfinish < @endDate
  `, p);
}

/** WO billing invoiced to the customer, split labour / material / misc — see getSpendingData. */
function woBilling(p: Params): Promise<WoBillingRow[]> {
  return query<WoBillingRow>(`
    ${FLEET_INTO_TEMP}

    SELECT w.assetnum, bl.billbatchnum, bl.linenum, bl.orgid
    INTO #lines
    FROM #fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = @siteId
    JOIN pluspbillline bl ON bl.refwo = w.wonum AND bl.siteid = w.siteid
    JOIN pluspbillbatch bb ON bb.billbatchnum = bl.billbatchnum AND bb.orgid = bl.orgid
    WHERE bb.status = 'BILLED'
      AND bb.pretaxtotal > 0
      AND bb.statusdate >= @startDate
      AND bb.statusdate < @endDate;

    SELECT
      l.assetnum,
      ISNULL(SUM(CASE
        WHEN tr.ownertable = 'LABTRANS' THEN lt.pluspbillprice
        WHEN tr.ownertable = 'PLUSPGBTRANS' AND g.description LIKE 'LABOUR%' THEN g.billprice
      END), 0) AS labor,
      ISNULL(SUM(CASE WHEN tr.ownertable = 'MATUSETRANS' THEN mt.pluspbillprice END), 0) AS material,
      ISNULL(SUM(CASE
        WHEN tr.ownertable = 'SERVRECTRANS' THEN st.pluspbillprice
        WHEN tr.ownertable = 'PLUSPGBTRANS' AND ISNULL(g.description, '') NOT LIKE 'LABOUR%' THEN g.billprice
      END), 0) AS misc
    FROM #lines l
    JOIN pluspbilllinetr tr ON tr.billbatchnum = l.billbatchnum AND tr.linenum = l.linenum AND tr.orgid = l.orgid
    LEFT JOIN labtrans lt ON tr.ownertable = 'LABTRANS' AND lt.labtransid = tr.ownerid
    LEFT JOIN matusetrans mt ON tr.ownertable = 'MATUSETRANS' AND mt.matusetransid = tr.ownerid
    LEFT JOIN servrectrans st ON tr.ownertable = 'SERVRECTRANS' AND st.servrectransid = tr.ownerid
    LEFT JOIN pluspgbtrans g ON tr.ownertable = 'PLUSPGBTRANS' AND g.pluspgbtransid = tr.ownerid
    GROUP BY l.assetnum
    OPTION (RECOMPILE);
  `, p);
}

/**
 * Contract (billing-schedule) billing on each vehicle's agreements; a line
 * carries no asset, so it is split evenly across the agreement's vehicles.
 */
function contractBilling(p: Params): Promise<ContractBillingRow[]> {
  // Temp tables pin the plan: as one CTE chain GBITR01V picked plans that ran >90s.
  return query<ContractBillingRow>(`
    ${FLEET_INTO_TEMP}

    SELECT f.assetnum, ce.agreement, ce.orgid
    INTO #va
    FROM #fleet f
    JOIN caentitle ce ON ce.siteid = @siteId AND ce.gb_vehiclenum = f.assetnum
    UNION
    SELECT f.assetnum, pm.gb_agreement, pm.orgid
    FROM #fleet f
    JOIN pm ON pm.siteid = @siteId AND pm.assetnum = f.assetnum
    WHERE pm.gb_agreement IS NOT NULL;

    SELECT a.agreement, a.orgid, SUM(bl.billedprice) AS total
    INTO #agbill
    FROM (SELECT DISTINCT agreement, orgid FROM #va) a
    JOIN pluspbillbatch bb ON bb.agreement = a.agreement AND bb.orgid = a.orgid
    JOIN pluspbillline bl ON bl.billbatchnum = bb.billbatchnum AND bl.orgid = bb.orgid
    WHERE bl.refwo IS NULL
      AND bb.status = 'BILLED'
      AND bb.statusdate >= @startDate
      AND bb.statusdate < @endDate
    GROUP BY a.agreement, a.orgid;

    -- Vehicles per billed agreement (all sites), to split each line evenly.
    SELECT x.agreement, x.orgid, COUNT(DISTINCT x.assetnum) AS vehicles
    INTO #agsize
    FROM (
      SELECT ce.agreement, ce.orgid, ce.gb_vehiclenum AS assetnum
      FROM caentitle ce JOIN #agbill b ON b.agreement = ce.agreement AND b.orgid = ce.orgid
      UNION
      SELECT pm.gb_agreement, pm.orgid, pm.assetnum
      FROM pm JOIN #agbill b ON b.agreement = pm.gb_agreement AND b.orgid = pm.orgid
    ) x
    GROUP BY x.agreement, x.orgid;

    SELECT va.assetnum, SUM(b.total / s.vehicles) AS total
    FROM #va va
    JOIN #agbill b ON b.agreement = va.agreement AND b.orgid = va.orgid
    JOIN #agsize s ON s.agreement = va.agreement AND s.orgid = va.orgid
    GROUP BY va.assetnum;
  `, p);
}

/** Odometer readings on WOs completed in the period, chronological per vehicle. */
function mileageReadings(p: Params): Promise<MileageRow[]> {
  return query<MileageRow>(`
    ${FLEET_CTE}
    SELECT w.assetnum, TRY_CONVERT(NUMERIC, w.gb_mileagereading) AS mileage
    FROM fleet f
    JOIN workorder w ON w.assetnum = f.assetnum AND w.siteid = f.siteid
    WHERE TRY_CONVERT(NUMERIC, w.gb_mileagereading) > 0
      AND w.actfinish IS NOT NULL
      AND w.actfinish >= @startDate
      AND w.actfinish < @endDate
    ORDER BY w.assetnum, w.actfinish
  `, p);
}

/** Latest confirmed comeback at the site — tells a real zero from comebacks no longer being confirmed. */
async function lastComebackCoded(): Promise<Date | null> {
  const [row] = await query<{ latest: Date | null }>(`
    SELECT MAX(w.reportdate) AS latest FROM workorder w WHERE w.siteid = @siteId AND ${CONFIRMED_COMEBACK}
  `, { siteId: { type: sql.VarChar, value: config.siteId } });
  return row?.latest ?? null;
}

/** Run every portfolio query for the period (in parallel; pool max is 10). */
export async function getPortfolioRaw(startDate: Date, endDate: Date): Promise<PortfolioRaw> {
  const p = periodParams(startDate, endDate);
  const [vehicles, downtime, counts, waits, workorders, woBill, contract, mileage, lastCbj] = await Promise.all([
    fleetVehicles(),
    downtimeIntervals(p),
    eventCounts(p),
    waitingTimes(p),
    periodWorkOrders(p),
    woBilling(p),
    contractBilling(p),
    mileageReadings(p),
    lastComebackCoded(),
  ]);
  return {
    vehicles, downtime, counts, waits, workorders,
    woBilling: woBill, contractBilling: contract, mileage, lastComebackCoded: lastCbj,
  };
}

/** Exposed for timing scripts and diagnostics only. */
export const __queries = { downtimeIntervals, eventCounts, waitingTimes, periodWorkOrders, woBilling, contractBilling, mileageReadings };
export const __periodParams = periodParams;
