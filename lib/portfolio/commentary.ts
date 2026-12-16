import { NO_MILEAGE, formatCostPerKm, formatDate, formatDecimal, formatHours, formatPct } from '../format';
import type { Benchmark } from './benchmark';
import type { VehicleScore } from './indicators';
import type { VehicleKpi } from './types';

export type Tone = 'good' | 'bad' | 'neutral';

export interface CommentLine {
  tone: Tone;
  text: string;
}

/** Uptime gap (percentage points) treated as "in line with peers". */
const UPTIME_TOLERANCE_PTS = 0.5;
/** Relative gap treated as material for cost/km and wait time. */
const RELATIVE_TOLERANCE = 0.15;
const CONTRACT_RENEWAL_DAYS = 90;

function relGap(value: number, peer: number): number | null {
  return peer > 0 ? (value - peer) / peer : null;
}

function uptimeLine(v: VehicleKpi, peer: number | undefined): CommentLine {
  if (peer === undefined) return { tone: 'neutral', text: `Uptime ${formatPct(v.uptimePct)}.` };
  const gap = v.uptimePct - peer;
  const peerText = `peer average ${formatPct(peer)}`;
  if (gap <= -UPTIME_TOLERANCE_PTS) {
    return { tone: 'bad', text: `Uptime ${formatPct(v.uptimePct)}, ${Math.abs(gap).toFixed(1)} pts below ${peerText} (${formatDecimal(v.downtimeDays)} downtime days).` };
  }
  if (gap >= UPTIME_TOLERANCE_PTS) {
    return { tone: 'good', text: `Uptime ${formatPct(v.uptimePct)}, ${gap.toFixed(1)} pts above ${peerText}.` };
  }
  return { tone: 'neutral', text: `Uptime ${formatPct(v.uptimePct)}, in line with ${peerText}.` };
}

function comebackLine(v: VehicleKpi, peer: number | undefined): CommentLine {
  if (v.comebackJobs === 0) return { tone: 'good', text: 'No comeback jobs in the period.' };
  const noun = v.comebackJobs === 1 ? 'comeback job' : 'comeback jobs';
  const peerText = peer !== undefined ? ` (peer average ${formatDecimal(peer)})` : '';
  return { tone: 'bad', text: `${v.comebackJobs} ${noun}${peerText}. Check whether the first visit resolved the fault.` };
}

function visitsLine(v: VehicleKpi, peer: number | undefined): CommentLine | null {
  if (peer === undefined || v.visits < 2) return null;
  if (v.visits >= peer * 1.5 && v.visits - peer >= 2) {
    return { tone: 'bad', text: `${v.visits} visits against a peer average of ${formatDecimal(peer)}. Check for recurring faults.` };
  }
  return null;
}

function waitLine(v: VehicleKpi, peer: number | undefined): CommentLine | null {
  if (v.avgWaitHours === null || v.waitTickets === 0 || peer === undefined) return null;
  const gap = relGap(v.avgWaitHours, peer);
  if (gap !== null && gap > RELATIVE_TOLERANCE * 2) {
    return { tone: 'bad', text: `Average service wait ${formatHours(v.avgWaitHours)} over ${v.waitTickets} queue tickets, against ${formatHours(peer)} for peers.` };
  }
  return null;
}

function costLine(v: VehicleKpi, peer: number | undefined): CommentLine | null {
  if (v.costPerKm === null || v.kmPeriod === null) {
    return { tone: 'neutral', text: `${NO_MILEAGE}. Cost/km is unavailable.` };
  }
  if (peer === undefined || peer <= 0) return null;
  const gap = relGap(v.costPerKm, peer);
  if (gap === null) return null;
  const pct = Math.round(Math.abs(gap) * 100);
  if (gap > RELATIVE_TOLERANCE) {
    return { tone: 'bad', text: `Cost/km ${formatCostPerKm(v.costPerKm)} is ${pct}% above peers (${formatCostPerKm(peer)}).` };
  }
  if (gap < -RELATIVE_TOLERANCE) {
    return { tone: 'good', text: `Cost/km ${formatCostPerKm(v.costPerKm)} is ${pct}% below peers (${formatCostPerKm(peer)}).` };
  }
  return null;
}

function contractLine(v: VehicleKpi, asOf: Date): CommentLine | null {
  if (!v.contractEnd) return null;
  const days = Math.round((new Date(v.contractEnd).getTime() - asOf.getTime()) / 86_400_000);
  if (days < 0) return { tone: 'neutral', text: `Contract ended ${formatDate(v.contractEnd)}.` };
  if (days <= CONTRACT_RENEWAL_DAYS) {
    return { tone: 'neutral', text: `Contract ends ${formatDate(v.contractEnd)}, ${days} days away: renewal window.` };
  }
  return null;
}

/** Plain-language findings for one vehicle, worst first. */
export function vehicleCommentary(v: VehicleKpi, score: VehicleScore, asOf: Date): CommentLine[] {
  const m = score.metrics;
  const lines = [
    uptimeLine(v, m.uptimePct?.peerAvg),
    comebackLine(v, m.comebackJobs?.peerAvg),
    visitsLine(v, m.visits?.peerAvg),
    waitLine(v, m.avgWaitHours?.peerAvg),
    costLine(v, m.costPerKm?.peerAvg),
    contractLine(v, asOf),
  ].filter((l): l is CommentLine => l !== null);
  const order: Record<Tone, number> = { bad: 0, neutral: 1, good: 2 };
  return [...lines].sort((a, b) => order[a.tone] - order[b.tone]);
}

/** Portfolio-level findings for the commentary panel. */
export function portfolioCommentary(
  rows: readonly VehicleKpi[],
  scores: ReadonlyMap<string, VehicleScore>,
  benchmark: Benchmark,
): CommentLine[] {
  if (rows.length === 0) return [];
  const lines: CommentLine[] = [];
  const ranked = benchmark.groups
    .filter(g => g.mainGroup !== 'Other' && g.total.vehicles >= 5 && g.total.uptimePct !== null)
    .sort((a, b) => (b.total.uptimePct ?? 0) - (a.total.uptimePct ?? 0));
  if (ranked.length >= 2) {
    const best = ranked[0];
    const worst = ranked.at(-1)!;
    lines.push({ tone: 'good', text: `${best.mainGroup} leads on uptime at ${formatPct(best.total.uptimePct)} across ${best.total.vehicles} vehicles.` });
    lines.push({ tone: 'bad', text: `${worst.mainGroup} trails at ${formatPct(worst.total.uptimePct)}, averaging ${formatDecimal(worst.total.downtimeDaysPerVehicle)} downtime days per vehicle.` });
  }

  const lagging = rows.filter(r => scores.get(r.assetnum)?.band === 'lagging');
  if (lagging.length > 0) {
    const share = Math.round((lagging.length / rows.length) * 100);
    lines.push({ tone: 'bad', text: `${lagging.length} vehicles (${share}%) lag their peers on the performance indicator. The selection’s average health index is ${formatDecimal(benchmark.portfolio.healthIndex)} out of 100.` });
  }

  const withCbj = rows.filter(r => r.comebackJobs > 0);
  if (withCbj.length > 0) {
    const total = withCbj.reduce((s, r) => s + r.comebackJobs, 0);
    lines.push({ tone: 'bad', text: `${total} comeback jobs on ${withCbj.length} vehicles.` });
  } else {
    lines.push({ tone: 'good', text: 'No comeback jobs in the period.' });
  }

  const chargeable = rows.map(r => r.chargeableBilling).sort((a, b) => b - a);
  const totalChargeable = chargeable.reduce((s, v) => s + v, 0);
  if (totalChargeable > 0 && rows.length >= 10) {
    const top = Math.max(1, Math.round(rows.length * 0.1));
    const share = Math.round((chargeable.slice(0, top).reduce((s, v) => s + v, 0) / totalChargeable) * 100);
    lines.push({ tone: 'neutral', text: `The top 10% of vehicles (${top}) account for ${share}% of chargeable billing.` });
  }

  const noKm = rows.length - benchmark.portfolio.vehiclesWithKm;
  if (noKm > 0) {
    lines.push({ tone: 'neutral', text: `${noKm} vehicles lack two qualifying mileage readings and are excluded from cost/km.` });
  }
  return lines;
}
