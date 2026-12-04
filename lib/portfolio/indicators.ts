import { CONTRACT_LABEL } from './groups';
import type { VehicleKpi } from './types';

/**
 * Performance indicator: each vehicle is ranked against its peers — same main
 * group and contract type — on five measures. A measure's score is the share
 * of peers the vehicle does better than (ties count half), so 0.5 = typical.
 * The indicator is the weighted mean, scaled to 0–100.
 *
 * Small peer sets give noisy ranks, so below MIN_PEERS vehicles the peer set
 * widens to the main group, then to the whole portfolio.
 */

export const MIN_PEERS = 5;

export type MetricKey = 'uptimePct' | 'comebackJobs' | 'repairs' | 'avgWaitHours' | 'costPerKm';
export type Band = 'leading' | 'on-par' | 'lagging';
export type MetricFlag = 'strong' | 'weak' | null;
export type PeerScope = 'group-contract' | 'group' | 'portfolio';

interface MetricDef {
  key: MetricKey;
  label: string;
  weight: number;
  higherIsBetter: boolean;
  value: (r: VehicleKpi) => number | null;
}

export const METRICS: readonly MetricDef[] = [
  { key: 'uptimePct', label: 'Uptime', weight: 0.35, higherIsBetter: true, value: r => r.uptimePct },
  { key: 'comebackJobs', label: 'Comeback jobs', weight: 0.2, higherIsBetter: false, value: r => r.comebackJobs },
  { key: 'repairs', label: 'Repairs', weight: 0.15, higherIsBetter: false, value: r => r.repairs },
  { key: 'avgWaitHours', label: 'Service wait', weight: 0.1, higherIsBetter: false, value: r => (r.waitTickets > 0 ? r.avgWaitHours : null) },
  { key: 'costPerKm', label: 'Cost/km', weight: 0.2, higherIsBetter: false, value: r => r.costPerKm },
];

export interface MetricScore {
  /** 0 (worst among peers) … 1 (best). */
  score: number;
  /** Peer mean (cost/km: peer fleet cost over peer fleet km). */
  peerAvg: number;
  flag: MetricFlag;
}

export interface VehicleScore {
  score: number;
  band: Band;
  peer: { scope: PeerScope; label: string; count: number };
  metrics: Partial<Record<MetricKey, MetricScore>>;
}

const LEADING_AT = 65;
const LAGGING_BELOW = 35;
const WEAK_AT = 0.2;
const STRONG_AT = 0.8;

export function bandFor(score: number): Band {
  if (score >= LEADING_AT) return 'leading';
  if (score >= LAGGING_BELOW) return 'on-par';
  return 'lagging';
}

/** Sorted values for fast "how many are below / equal" lookups. */
interface Distribution {
  sorted: number[];
  mean: number;
}

function lowerBound(sorted: readonly number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < x) lo = mid + 1; else hi = mid;
  }
  return lo;
}

function upperBound(sorted: readonly number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] <= x) lo = mid + 1; else hi = mid;
  }
  return lo;
}

function midRank(dist: Distribution, x: number, higherIsBetter: boolean): number {
  const below = lowerBound(dist.sorted, x);
  const equal = upperBound(dist.sorted, x) - below;
  const above = dist.sorted.length - below - equal;
  const worse = higherIsBetter ? below : above;
  return (worse + equal / 2) / dist.sorted.length;
}

function peerMean(peers: readonly VehicleKpi[], metric: MetricDef, values: number[]): number {
  if (metric.key === 'costPerKm') {
    const withKm = peers.filter(p => p.km !== null && p.km > 0);
    const km = withKm.reduce((s, p) => s + (p.km ?? 0), 0);
    return km > 0 ? withKm.reduce((s, p) => s + p.totalCost, 0) / km : 0;
  }
  return values.reduce((s, v) => s + v, 0) / values.length;
}

type PeerSet = { scope: PeerScope; label: string; rows: readonly VehicleKpi[]; dists: Map<MetricKey, Distribution> };

function makePeerSet(scope: PeerScope, label: string, rows: readonly VehicleKpi[]): PeerSet {
  const dists = new Map<MetricKey, Distribution>();
  for (const metric of METRICS) {
    const values = rows.map(metric.value).filter((v): v is number => v !== null && Number.isFinite(v));
    if (values.length === 0) continue;
    dists.set(metric.key, { sorted: [...values].sort((a, b) => a - b), mean: peerMean(rows, metric, values) });
  }
  return { scope, label, rows, dists };
}

function groupBy(rows: readonly VehicleKpi[], key: (r: VehicleKpi) => string): Map<string, VehicleKpi[]> {
  // Local accumulator: built and returned here, never shared while mutating.
  const map = new Map<string, VehicleKpi[]>();
  for (const r of rows) {
    const k = key(r);
    const bucket = map.get(k);
    if (bucket) bucket.push(r); else map.set(k, [r]);
  }
  return map;
}

function contractLabel(r: VehicleKpi): string {
  return r.contract ? CONTRACT_LABEL[r.contract] : 'No contract';
}

function scoreVehicle(r: VehicleKpi, peers: PeerSet): VehicleScore {
  const metrics: Partial<Record<MetricKey, MetricScore>> = {};
  let weighted = 0;
  let weights = 0;
  for (const metric of METRICS) {
    const v = metric.value(r);
    const dist = peers.dists.get(metric.key);
    if (v === null || !Number.isFinite(v) || !dist) continue;
    const score = midRank(dist, v, metric.higherIsBetter);
    const flag: MetricFlag = score <= WEAK_AT ? 'weak' : score >= STRONG_AT ? 'strong' : null;
    metrics[metric.key] = { score, peerAvg: dist.mean, flag };
    weighted += score * metric.weight;
    weights += metric.weight;
  }
  const score = weights > 0 ? Math.round((weighted / weights) * 1000) / 10 : 50;
  return {
    score,
    band: bandFor(score),
    peer: { scope: peers.scope, label: peers.label, count: peers.rows.length },
    metrics,
  };
}

/** Score every vehicle against its peers; keyed by assetnum. */
export function scoreFleet(rows: readonly VehicleKpi[]): Map<string, VehicleScore> {
  const portfolio = makePeerSet('portfolio', 'Whole portfolio', rows);
  const byGroup = new Map(
    [...groupBy(rows, r => r.mainGroup)].map(([g, rs]) => [g, makePeerSet('group', g, rs)] as const),
  );
  const byGroupContract = new Map(
    [...groupBy(rows, r => `${r.mainGroup}|${r.contract}`)].map(([k, rs]) =>
      [k, makePeerSet('group-contract', `${rs[0].mainGroup} · ${contractLabel(rs[0])}`, rs)] as const),
  );

  const pick = (r: VehicleKpi): PeerSet => {
    const gc = byGroupContract.get(`${r.mainGroup}|${r.contract}`);
    if (gc && gc.rows.length >= MIN_PEERS) return gc;
    const g = byGroup.get(r.mainGroup);
    if (g && g.rows.length >= MIN_PEERS) return g;
    return portfolio;
  };

  return new Map(rows.map(r => [r.assetnum, scoreVehicle(r, pick(r))]));
}
