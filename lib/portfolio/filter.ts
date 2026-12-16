import { healthIndex } from './health-index';
import type { Band, VehicleScore } from './indicators';
import type { ContractCode, EuroClass, MainGroup, VehicleKpi } from './types';

export interface PortfolioFilters {
  search: string;
  group: MainGroup | 'all';
  contract: ContractCode | 'all';
  euro: Exclude<EuroClass, ''> | 'all';
  band: Band | 'all';
}

export const EMPTY_FILTERS: PortfolioFilters = { search: '', group: 'all', contract: 'all', euro: 'all', band: 'all' };

export type SortKey =
  | 'vehicleNo' | 'customerName' | 'mainGroup' | 'contract' | 'contractEnd'
  | 'uptimePct' | 'comebackJobs' | 'avgWaitHours' | 'services' | 'visits'
  | 'totalCost' | 'contractBilling' | 'chargeableBilling' | 'costPerKm' | 'score' | 'healthIndex';

export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

export function isFiltered(f: PortfolioFilters): boolean {
  return f.search.trim() !== '' || f.group !== 'all' || f.contract !== 'all' || f.euro !== 'all' || f.band !== 'all';
}

function matchesSearch(r: VehicleKpi, q: string): boolean {
  if (!q) return true;
  return [r.vehicleNo, r.assetnum, r.customerName, r.customer, r.agreement, r.modelCode, r.description]
    .some(v => (v ?? '').toLowerCase().includes(q));
}

export function applyFilters(
  rows: readonly VehicleKpi[],
  f: PortfolioFilters,
  scores: ReadonlyMap<string, VehicleScore>,
): VehicleKpi[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(r =>
    (f.group === 'all' || r.mainGroup === f.group) &&
    (f.contract === 'all' || r.contract === f.contract) &&
    (f.euro === 'all' || r.euroClass === f.euro) &&
    (f.band === 'all' || scores.get(r.assetnum)?.band === f.band) &&
    matchesSearch(r, q));
}

function sortValue(r: VehicleKpi, key: SortKey, scores: ReadonlyMap<string, VehicleScore>): string | number | null {
  if (key === 'healthIndex') return healthIndex(r).index;
  if (key === 'score') return scores.get(r.assetnum)?.score ?? null;
  if (key === 'contractEnd') return r.contractEnd ? new Date(r.contractEnd).getTime() : null;
  if (key === 'avgWaitHours') return r.waitTickets > 0 ? r.avgWaitHours : null;
  return r[key];
}

/** Stable sort; missing values always sink to the bottom. */
export function sortRows(
  rows: readonly VehicleKpi[],
  sort: SortState,
  scores: ReadonlyMap<string, VehicleScore>,
): VehicleKpi[] {
  const sign = sort.dir === 'asc' ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, v: sortValue(r, sort.key, scores) }))
    .sort((a, b) => {
      if (a.v === null || a.v === '') return b.v === null || b.v === '' ? a.i - b.i : 1;
      if (b.v === null || b.v === '') return -1;
      const cmp = typeof a.v === 'number' && typeof b.v === 'number'
        ? a.v - b.v
        : String(a.v).localeCompare(String(b.v));
      return cmp !== 0 ? cmp * sign : a.i - b.i;
    })
    .map(x => x.r);
}
