import { formatDecimal } from '../format';
import { healthIndex } from './health-index';
import { toCsv, type CsvCell } from '../csv';
import type { Benchmark, BenchmarkStats } from './benchmark';
import { CONTRACT_LABEL } from './groups';
import type { VehicleScore } from './indicators';
import type { ContractCode, VehicleKpi } from './types';

const r2 = (v: number | null): number | null => (v === null ? null : Math.round(v * 100) / 100);
const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : '');
const contractName = (c: ContractCode | ''): string => (c ? CONTRACT_LABEL[c] : '');

const BAND_LABEL = { leading: 'Leading', 'on-par': 'On par', lagging: 'Lagging' } as const;

/** Section 1 export: the Excel column order, plus the indicator. */
export function vehiclesCsv(rows: readonly VehicleKpi[], scores: ReadonlyMap<string, VehicleScore>): string {
  const header = [
    'S/No.', 'Customer', 'Customer code', 'Vehicle No.', 'Chassis', 'Main Group', 'Model', 'Euro',
    'Contract Type', 'Agreement', 'Contract Start Date', 'Contract End Date',
    'Uptime (days)', 'Uptime %', 'Uptime Score', 'Uptime Health Score', 'Downtime (days)',
    'Comeback Job', 'Comeback Score', 'Comeback Health Score', 'Average Service Waiting Time (h)',
    'Waiting Score', 'Waiting Health Score',
    'No. of Service', 'No. of Visits', 'Visits Score', 'Visits Health Score', 'Vehicle Health Index',
    'Total Cost (SGD)', 'Contract Billing (SGD)', 'Chargeable Billing (SGD)',
    'Distance (km)', 'Mileage per year (km)', 'Cost/km (SGD)', 'Performance Indicator', 'Indicator Band', 'Peer Group', 'Peers',
  ];
  const body: CsvCell[][] = rows.map((r, i) => {
    const s = scores.get(r.assetnum);
    const { index, measures } = healthIndex(r);
    const scoresFor = (key: typeof measures[number]['key']) => {
      const m = measures.find(item => item.key === key);
      return [m?.score, m?.contribution?.toFixed(2)];
    };
    return [
      i + 1, r.customerName, r.customer, r.vehicleNo, r.assetnum, r.mainGroup, r.modelCode, r.euroClass,
      contractName(r.contract), r.agreement, day(r.contractStart), day(r.contractEnd),
      r.uptimeDays, r.uptimePct, ...scoresFor('uptimePct'), r.downtimeDays,
      r.comebackJobs, ...scoresFor('comebackJobs'), r.waitTickets > 0 ? r.avgWaitHours : null, ...scoresFor('avgWaitHours'),
      r.services, r.visits, ...scoresFor('visits'), formatDecimal(index),
      r.totalCost, r.contractBilling, r.chargeableBilling,
      r.km, r.kmPerYear, r.costPerKm, s?.score ?? null, s ? BAND_LABEL[s.band] : '', s?.peer.label ?? '', s?.peer.count ?? null,
    ];
  });
  return toCsv(header, body);
}

function statsCells(s: BenchmarkStats): CsvCell[] {
  return [
    s.vehicles, r2(s.uptimePct), s.healthIndex === null ? null : formatDecimal(s.healthIndex),
    r2(s.downtimeDaysPerVehicle), s.comebackJobs, r2(s.comebackPerVehicle),
    r2(s.avgWaitHours), r2(s.servicesPerVehicle), r2(s.visitsPerVehicle),
    r2(s.totalCost), r2(s.costPerVehicle), r2(s.contractBilling), r2(s.contractPerVehicle),
    r2(s.chargeableBilling), r2(s.chargeablePerVehicle), s.kmPerYear, r2(s.costPerKm),
  ];
}

/** Section 2 export: main group × contract type. */
export function benchmarkCsv(b: Benchmark): string {
  const header = [
    'Main Group', 'Contract Type', 'No. of Vehicles', 'Uptime %', 'Health Index', 'Downtime days / vehicle', 'Comeback Jobs',
    'Comeback / vehicle', 'Average Service Waiting Time (h)', 'Services / vehicle', 'Visits / vehicle',
    'Total Cost (SGD)', 'Total Cost / vehicle', 'Contract Billing (SGD)', 'Contract Billing / vehicle',
    'Chargeable Billing (SGD)', 'Chargeable Billing / vehicle', 'Total mileage per year (km)', 'Cost/km (SGD)',
  ];
  const body: CsvCell[][] = b.groups.flatMap(g => [
    [g.mainGroup, 'All', ...statsCells(g.total)],
    ...g.byContract.map(c => [g.mainGroup, contractName(c.contract) || 'None', ...statsCells(c.stats)]),
  ]);
  return toCsv(header, [...body, ['Portfolio', 'All', ...statsCells(b.portfolio)]]);
}
