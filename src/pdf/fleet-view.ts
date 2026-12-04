import type { FleetReport, VehicleReport } from '../aggregator';
import {
  formatCostPerKm, formatDate, formatDecimal, formatMoney, formatMoneyWhole, formatNumber, formatPct, formatTimestamp,
} from '../../lib/format';
import { CONTRACT_ORDER, classifyModel } from '../../lib/portfolio/groups';
import {
  COUNT_LIMITS, barRows, contractInfo, downtimeTone, figure, periodDaysOf, plural, toneFor, uptimePct, TONE_LABEL,
  type BarRow, type ContractInfo, type Figure, type Tone,
} from './shared';

export interface FleetVehicleRow {
  index: number;
  vehicle: string;
  model: string;
  contract: ContractInfo | null;
  uptime: string;
  uptimePct: number;
  downtime: string;
  tone: Tone;
  cbj: string;
  breakdowns: string;
  services: string;
  repairs: string;
  totalCost: string;
  overdue: boolean;
}

export interface AttentionRow {
  tone: Tone;
  flag: string;
  vehicle: string;
  detail: string;
}

export interface FleetReportView {
  customerName: string;
  /** Long names are set smaller so the hero stays on one or two lines. */
  longTitle: boolean;
  customer: string;
  period: { start: string; end: string; days: number };
  fleetSize: string;
  contractMix: (ContractInfo & { count: string })[];
  uptime: { value: string; pct: number; tone: Tone; toneLabel: string; note: string };
  highlights: { tone: Tone; text: string }[];
  figures: Figure[];
  spending: { total: string; rows: BarRow[]; costPerKm: string };
  attention: AttentionRow[];
  vehicles: FleetVehicleRow[];
  generatedAt: string;
}

const LONG_TITLE_CHARS = 18;

const vehicleLabel = (v: VehicleReport) => v.vehicle.vehicleNo || v.vehicle.assetnum;

function contractMix(vehicles: readonly VehicleReport[]): FleetReportView['contractMix'] {
  return CONTRACT_ORDER.flatMap(code => {
    const count = vehicles.filter(v => v.vehicle.salesType === code).length;
    const info = contractInfo(code);
    return info && count > 0 ? [{ ...info, count: formatNumber(count) }] : [];
  });
}

function vehicleRows(vehicles: readonly VehicleReport[], days: number): FleetVehicleRow[] {
  return [...vehicles]
    .sort((a, b) => b.parameters.downtimeDays - a.parameters.downtimeDays)
    .map((v, i) => {
      const up = uptimePct(v.parameters.downtimeDays, days);
      return {
        index: i + 1,
        vehicle: vehicleLabel(v),
        model: classifyModel(v.vehicle.vehicleModel),
        contract: contractInfo(v.vehicle.salesType),
        uptime: formatPct(up),
        uptimePct: Math.round(up * 10) / 10,
        downtime: formatDecimal(v.parameters.downtimeDays),
        tone: downtimeTone(v.parameters.downtimeDays, days),
        cbj: formatNumber(v.parameters.cbjCount),
        breakdowns: formatNumber(v.parameters.breakdownCount),
        services: formatNumber(v.maintenance.serviceCount),
        repairs: formatNumber(v.maintenance.repairCount),
        totalCost: formatMoneyWhole(v.spending.totalCost),
        overdue: v.schedule.serviceOverdue,
      };
    });
}

function attentionRows(r: FleetReport, days: number): AttentionRow[] {
  const byAsset = new Map(r.vehicles.map(v => [v.vehicle.assetnum, vehicleLabel(v)]));
  const rows: AttentionRow[] = [];
  const worst = r.summary.worstDowntime;
  if (worst && worst.days > 0) {
    rows.push({
      tone: downtimeTone(worst.days, days),
      flag: 'Highest downtime',
      vehicle: byAsset.get(worst.assetnum) ?? worst.assetnum,
      detail: `${formatDecimal(worst.days)} days, ${formatPct(uptimePct(worst.days, days))} uptime`,
    });
  }
  const cbj = r.summary.worstCBJ;
  if (cbj && cbj.count > 0) {
    rows.push({ tone: 'action', flag: 'Most comeback jobs', vehicle: byAsset.get(cbj.assetnum) ?? cbj.assetnum, detail: plural(cbj.count, 'comeback job') });
  }
  for (const asset of r.summary.overdueVehicles) {
    rows.push({ tone: 'action', flag: 'Service overdue', vehicle: byAsset.get(asset) ?? asset, detail: 'Preventive service past due date' });
  }
  return rows;
}

/** Fleet totals are judged per vehicle, against the same limits as a single vehicle. */
function perVehicleFigure(label: string, total: number, vehicles: number): Figure {
  const avg = vehicles > 0 ? total / vehicles : 0;
  return figure({
    label,
    value: formatNumber(total),
    note: `${formatDecimal(avg, 2)} per vehicle`,
    tone: toneFor(avg, COUNT_LIMITS.watch, COUNT_LIMITS.action),
  });
}

function summaryFigures(r: FleetReport, days: number): Figure[] {
  const s = r.summary;
  const overdue = s.overdueVehicles.length;
  return [
    figure({ label: 'Downtime per vehicle', value: formatDecimal(s.avgDowntimeDays), unit: 'days', note: `${formatDecimal(s.totalDowntimeDays)} days in total`, tone: downtimeTone(s.avgDowntimeDays, days) }),
    perVehicleFigure('Comeback jobs', s.totalCBJ, r.vehicleCount),
    perVehicleFigure('Breakdowns', s.totalBreakdown, r.vehicleCount),
    figure({ label: 'Services', value: formatNumber(s.totalServiceCount), note: 'Across the fleet', tone: 'neutral' }),
    figure({ label: 'Repairs', value: formatNumber(s.totalRepairCount), note: 'Across the fleet', tone: 'neutral' }),
    figure({ label: 'Service overdue', value: formatNumber(overdue), note: `of ${plural(r.vehicleCount, 'vehicle')}`, tone: overdue > 0 ? 'action' : 'good' }),
  ];
}

function highlights(r: FleetReport, up: number, days: number): FleetReportView['highlights'] {
  const s = r.summary;
  const lines: FleetReportView['highlights'] = [{
    tone: downtimeTone(s.avgDowntimeDays, days),
    text: `Fleet available ${formatPct(up)} of the ${days}-day period on average, ${formatDecimal(s.avgDowntimeDays)} downtime days per vehicle.`,
  }];
  const atRisk = r.vehicles.filter(v => downtimeTone(v.parameters.downtimeDays, days) === 'action').length;
  if (atRisk > 0) lines.push({ tone: 'action', text: `${plural(atRisk, 'vehicle')} above the downtime limit for the period.` });
  if (s.overdueVehicles.length > 0) lines.push({ tone: 'action', text: `${plural(s.overdueVehicles.length, 'vehicle')} overdue for preventive service.` });
  else lines.push({ tone: 'good', text: 'Every vehicle is on its service schedule.' });
  if (s.totalCBJ > 0) lines.push({ tone: 'action', text: `${plural(s.totalCBJ, 'comeback job')} across the fleet.` });
  lines.push({
    tone: 'neutral',
    text: `Billed ${formatMoney(s.totalCost)} in the period${s.avgCostPerKm ? `, ${formatCostPerKm(s.avgCostPerKm)} per km on average` : ''}.`,
  });
  return lines;
}

export function buildFleetView(r: FleetReport): FleetReportView {
  const days = periodDaysOf(r.period.startDate, r.period.endDate);
  const ups = r.vehicles.map(v => uptimePct(v.parameters.downtimeDays, days));
  const up = ups.length > 0 ? ups.reduce((a, b) => a + b, 0) / ups.length : 100;
  const tone = downtimeTone(r.summary.avgDowntimeDays, days);
  const s = r.summary;
  return {
    customerName: r.customerName || r.customer,
    longTitle: (r.customerName || r.customer).length > LONG_TITLE_CHARS,
    customer: r.customer,
    period: { start: formatDate(r.period.startDate), end: formatDate(r.period.endDate), days },
    fleetSize: plural(r.vehicleCount, 'vehicle'),
    contractMix: contractMix(r.vehicles),
    uptime: { value: formatPct(up), pct: Math.round(up * 10) / 10, tone, toneLabel: TONE_LABEL[tone], note: 'Average per vehicle' },
    highlights: highlights(r, up, days),
    figures: summaryFigures(r, days),
    spending: {
      total: formatMoney(s.totalCost),
      rows: barRows([
        { label: 'Contract billing', amount: s.totalContractBilling, value: formatMoney(s.totalContractBilling) },
        { label: 'Labour', amount: s.totalLaborCost, value: formatMoney(s.totalLaborCost), note: 'Work-order billing' },
        { label: 'Material', amount: s.totalMaterialCost, value: formatMoney(s.totalMaterialCost), note: 'Work-order billing' },
        { label: 'Miscellaneous', amount: s.totalMiscCost, value: formatMoney(s.totalMiscCost), note: 'DDE billing' },
      ]),
      costPerKm: s.avgCostPerKm ? formatCostPerKm(s.avgCostPerKm) : '—',
    },
    attention: attentionRows(r, days),
    vehicles: vehicleRows(r.vehicles, days),
    generatedAt: formatTimestamp(new Date(r.generatedAt).toISOString()),
  };
}
