import { classifyModel, isContractCode, modelCodeOf, normalizeEuroClass } from '../lib/portfolio/groups';
import type { PortfolioReport, VehicleKpi } from '../lib/portfolio/types';
import { computeDowntime } from './queries/parameters';
import { summarizeVisits } from './workshop';
import { extrapolateMileage, periodDaysOf } from './mileage';
import type { PortfolioRaw, PeriodWoRow } from './queries/portfolio';
import type { WarrantiedVehicle } from './queries/vehicle-list';

const round = (v: number, dp: number): number => Math.round(v * 10 ** dp) / 10 ** dp;

const toIso = (d: Date | string | null): string | null => (d ? new Date(d).toISOString() : null);

function byAsset<T extends { assetnum: string }>(rows: readonly T[]): Map<string, T[]> {
  // Local accumulator: built and returned here, never shared while mutating.
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const bucket = map.get(r.assetnum);
    if (bucket) bucket.push(r); else map.set(r.assetnum, [r]);
  }
  return map;
}

function first<T>(map: ReadonlyMap<string, T[]>, assetnum: string): T | undefined {
  return map.get(assetnum)?.[0];
}

interface Indexed {
  downtime: Map<string, PortfolioRaw['downtime']>;
  counts: Map<string, PortfolioRaw['counts']>;
  waits: Map<string, PortfolioRaw['waits']>;
  workorders: Map<string, PeriodWoRow[]>;
  woBilling: Map<string, PortfolioRaw['woBilling']>;
  contractBilling: Map<string, PortfolioRaw['contractBilling']>;
  mileage: Map<string, PortfolioRaw['mileage']>;
}

function index(raw: PortfolioRaw): Indexed {
  return {
    downtime: byAsset(raw.downtime),
    counts: byAsset(raw.counts),
    waits: byAsset(raw.waits),
    workorders: byAsset(raw.workorders),
    woBilling: byAsset(raw.woBilling),
    contractBilling: byAsset(raw.contractBilling),
    mileage: byAsset(raw.mileage),
  };
}

function buildRow(v: WarrantiedVehicle, ix: Indexed, days: number): VehicleKpi {
  const a = v.assetnum;
  const downtime = computeDowntime(ix.downtime.get(a) ?? []);
  const uptimeDays = Math.max(0, days - downtime.days);
  const counts = first(ix.counts, a);
  const wait = first(ix.waits, a);
  const { serviceCount, visitCount } = summarizeVisits(ix.workorders.get(a) ?? []);
  const bill = first(ix.woBilling, a);
  const contractRaw = first(ix.contractBilling, a)?.total ?? 0;
  const chargeableRaw = (bill?.labor ?? 0) + (bill?.material ?? 0) + (bill?.misc ?? 0);
  const totalRaw = contractRaw + chargeableRaw;
  const distance = extrapolateMileage(ix.mileage.get(a) ?? [], days, totalRaw);

  return {
    assetnum: a,
    vehicleNo: v.vehicleNo,
    description: v.description,
    customer: v.pluspcustomer,
    customerName: v.customerName ?? v.pluspcustomer,
    agreement: v.agreement,
    contract: isContractCode(v.salesType) ? v.salesType : '',
    contractStart: toIso(v.warrantyStart),
    contractEnd: toIso(v.warrantyEnd),
    modelCode: modelCodeOf(v.vehicleModel),
    mainGroup: classifyModel(v.vehicleModel),
    euroClass: normalizeEuroClass(v.engineClass),
    downtimeDays: downtime.days,
    uptimeDays: round(uptimeDays, 1),
    uptimePct: round((uptimeDays / days) * 100, 2),
    comebackJobs: counts?.cbj ?? 0,
    breakdowns: counts?.breakdown ?? 0,
    avgWaitHours: wait && wait.tickets > 0 ? round(wait.avgHours, 1) : null,
    waitTickets: wait?.tickets ?? 0,
    services: serviceCount,
    visits: visitCount,
    contractBilling: round(contractRaw, 2),
    chargeableBilling: round(chargeableRaw, 2),
    totalCost: round(totalRaw, 2),
    km: distance.kmPeriod === null ? null : distance.mileageDelta,
    kmPerYear: distance.mileagePerYear,
    kmPeriod: distance.kmPeriod,
    costPerKm: distance.costPerKm,
  };
}

/** Turn raw portfolio query results into one KPI row per vehicle. */
export function assemblePortfolio(raw: PortfolioRaw, startDate: Date, endDate: Date): PortfolioReport {
  const days = periodDaysOf(startDate, endDate);
  const ix = index(raw);
  return {
    period: { startDate: startDate.toISOString(), endDate: endDate.toISOString(), days },
    vehicles: raw.vehicles.map(v => buildRow(v, ix, days)),
    dataNotes: { lastComebackCoded: toIso(raw.lastComebackCoded) },
    generatedAt: new Date().toISOString(),
  };
}
