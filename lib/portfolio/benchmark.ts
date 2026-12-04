import { CONTRACT_ORDER, MAIN_GROUPS } from './groups';
import type { ContractCode, MainGroup, VehicleKpi } from './types';

/** Aggregate performance of a set of vehicles — one row of "2. Benchmark Data". */
export interface BenchmarkStats {
  vehicles: number;
  /** Mean uptime % per vehicle; null for an empty set. */
  uptimePct: number | null;
  downtimeDaysPerVehicle: number;
  comebackJobs: number;
  comebackPerVehicle: number;
  /** Ticket-weighted mean wait in hours; null when no tickets. */
  avgWaitHours: number | null;
  waitTickets: number;
  services: number;
  servicesPerVehicle: number;
  repairs: number;
  repairsPerVehicle: number;
  totalCost: number;
  contractBilling: number;
  chargeableBilling: number;
  costPerVehicle: number;
  contractPerVehicle: number;
  chargeablePerVehicle: number;
  /** Fleet cost over fleet km, vehicles with mileage only. */
  costPerKm: number | null;
  km: number;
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

export function summarize(rows: readonly VehicleKpi[]): BenchmarkStats {
  const n = rows.length;
  const ticketed = rows.filter(r => r.avgWaitHours !== null && r.waitTickets > 0);
  const waitTickets = sum(ticketed, r => r.waitTickets);
  const withKm = rows.filter(r => r.km !== null && r.km > 0);
  const km = sum(withKm, r => r.km ?? 0);
  const comebackJobs = sum(rows, r => r.comebackJobs);
  const services = sum(rows, r => r.services);
  const repairs = sum(rows, r => r.repairs);
  const totalCost = sum(rows, r => r.totalCost);
  const contractBilling = sum(rows, r => r.contractBilling);
  const chargeableBilling = sum(rows, r => r.chargeableBilling);

  return {
    vehicles: n,
    uptimePct: n > 0 ? sum(rows, r => r.uptimePct) / n : null,
    downtimeDaysPerVehicle: perVehicle(sum(rows, r => r.downtimeDays), n),
    comebackJobs,
    comebackPerVehicle: perVehicle(comebackJobs, n),
    avgWaitHours: waitTickets > 0 ? sum(ticketed, r => (r.avgWaitHours ?? 0) * r.waitTickets) / waitTickets : null,
    waitTickets,
    services,
    servicesPerVehicle: perVehicle(services, n),
    repairs,
    repairsPerVehicle: perVehicle(repairs, n),
    totalCost,
    contractBilling,
    chargeableBilling,
    costPerVehicle: perVehicle(totalCost, n),
    contractPerVehicle: perVehicle(contractBilling, n),
    chargeablePerVehicle: perVehicle(chargeableBilling, n),
    costPerKm: km > 0 ? sum(withKm, r => r.totalCost) / km : null,
    km,
    vehiclesWithKm: withKm.length,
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
