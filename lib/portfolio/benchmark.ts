import { healthIndex } from './health-index';
import { CONTRACT_ORDER, MAIN_GROUPS } from './groups';
import type { ContractCode, MainGroup, VehicleKpi } from './types';

/** Aggregate performance of a set of vehicles — one row of "2. Benchmark Data". */
export interface BenchmarkStats {
  vehicles: number;
  /** Mean uptime % per vehicle; null for an empty set. */
  uptimePct: number | null;
  healthIndex: number | null;
  downtimeDaysPerVehicle: number;
  comebackJobs: number;
  comebackPerVehicle: number;
  /** Ticket-weighted mean wait in hours; null when no tickets. */
  avgWaitHours: number | null;
  waitTickets: number;
  services: number;
  servicesPerVehicle: number;
  visits: number;
  visitsPerVehicle: number;
  totalCost: number;
  contractBilling: number;
  chargeableBilling: number;
  costPerVehicle: number;
  contractPerVehicle: number;
  chargeablePerVehicle: number;
  /** Period billing over estimated period distance for vehicles with usable mileage. */
  costPerKm: number | null;
  kmPerYear: number;
  vehiclesWithKm: number;
}

export interface ContractBenchmark {
  contract: ContractCode | '';
  stats: BenchmarkStats;
}

export interface GroupBenchmark {
  mainGroup: MainGroup;
  total: BenchmarkStats;
  byContract: ContractBenchmark[];
}

export interface Benchmark {
  groups: GroupBenchmark[];
  portfolio: BenchmarkStats;
}

const sum = (rows: readonly VehicleKpi[], pick: (r: VehicleKpi) => number): number =>
  rows.reduce((s, r) => s + pick(r), 0);

const perVehicle = (total: number, n: number): number => (n > 0 ? total / n : 0);

export function mileageStats(rows: readonly VehicleKpi[]) {
  const eligible = rows.filter(r => r.kmPeriod !== null && r.kmPeriod > 0);
  const km = sum(eligible, r => r.kmPeriod ?? 0);
  return {
    costPerKm: km > 0 ? sum(eligible, r => r.totalCost) / km : null,
    kmPerYear: sum(eligible, r => r.kmPerYear ?? 0),
    vehiclesWithKm: eligible.length,
  };
}

export function summarize(rows: readonly VehicleKpi[]): BenchmarkStats {
  const n = rows.length;
  const ticketed = rows.filter(r => r.avgWaitHours !== null && r.waitTickets > 0);
  const waitTickets = sum(ticketed, r => r.waitTickets);
  const comebackJobs = sum(rows, r => r.comebackJobs);
  const services = sum(rows, r => r.services);
  const visits = sum(rows, r => r.visits);
  const totalCost = sum(rows, r => r.totalCost);
  const contractBilling = sum(rows, r => r.contractBilling);
  const chargeableBilling = sum(rows, r => r.chargeableBilling);

  return {
    vehicles: n,
    healthIndex: n > 0 ? sum(rows, r => healthIndex(r).index) / n : null,
    uptimePct: n > 0 ? sum(rows, r => r.uptimePct) / n : null,
    downtimeDaysPerVehicle: perVehicle(sum(rows, r => r.downtimeDays), n),
    comebackJobs,
    comebackPerVehicle: perVehicle(comebackJobs, n),
    avgWaitHours: waitTickets > 0 ? sum(ticketed, r => (r.avgWaitHours ?? 0) * r.waitTickets) / waitTickets : null,
    waitTickets,
    services,
    servicesPerVehicle: perVehicle(services, n),
    visits,
    visitsPerVehicle: perVehicle(visits, n),
    totalCost,
    contractBilling,
    chargeableBilling,
    costPerVehicle: perVehicle(totalCost, n),
    contractPerVehicle: perVehicle(contractBilling, n),
    chargeablePerVehicle: perVehicle(chargeableBilling, n),
    ...mileageStats(rows),
  };
}

function contractRank(c: ContractCode | ''): number {
  const i = c === '' ? -1 : CONTRACT_ORDER.indexOf(c);
  return i < 0 ? CONTRACT_ORDER.length : i;
}

/** Main group × contract type benchmark, groups in grouping-sheet order. */
export function buildBenchmark(rows: readonly VehicleKpi[]): Benchmark {
  const groups = MAIN_GROUPS.flatMap((mainGroup): GroupBenchmark[] => {
    const inGroup = rows.filter(r => r.mainGroup === mainGroup);
    if (inGroup.length === 0) return [];
    const contracts = [...new Set(inGroup.map(r => r.contract))].sort((a, b) => contractRank(a) - contractRank(b));
    return [{
      mainGroup,
      total: summarize(inGroup),
      byContract: contracts.map(contract => ({
        contract,
        stats: summarize(inGroup.filter(r => r.contract === contract)),
      })),
    }];
  });
  return { groups, portfolio: summarize(rows) };
}
