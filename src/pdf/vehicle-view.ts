import type { VehicleReport } from '../aggregator';
import {
  EM_DASH, formatCostPerKm, formatDate, formatDecimal, formatHours, formatKm, formatMoney, formatNumber, formatPct,
  formatTimestamp,
} from '../../lib/format';
import { classifyModel, modelCodeOf, normalizeEuroClass } from '../../lib/portfolio/groups';
import {
  COUNT_LIMITS, WAIT_HOURS_LIMITS, barRows, contractInfo, downtimeTone, figure, periodDaysOf, plural, toneFor,
  uptimePct, TONE_LABEL,
  type BarRow, type ContractInfo, type Figure, type Tone,
} from './shared';

export interface Field {
  label: string;
  value: string;
  sub?: string;
}

export interface PmRow {
  pmnum: string;
  pkg: string;
  wonum: string;
  woStatus: string;
  lastDone: string;
  nextDue: string;
  mileage: string;
  overdue: boolean;
}

export interface EntitlementRow {
  code: string;
  desc: string;
  total: string;
  used: string;
  balance: string;
  usedPct: number;
  exhausted: boolean;
  period: string;
}

export interface VehicleReportView {
  title: string;
  description: string;
  period: { start: string; end: string; days: number };
  contract: ContractInfo | null;
  group: string;
  modelCode: string;
  euro: string;
  identity: Field[];
  uptime: { value: string; pct: number; downtime: string; tone: Tone; toneLabel: string };
  highlights: { tone: Tone; text: string }[];
  performance: Figure[];
  maintenance: Figure[];
  outstandingJobs: { wonum: string; description: string; type: string; status: string; reported: string }[];
  recalls: { number: string; campaign: string; status: string }[];
  schedule: { overdue: boolean; statusLabel: string; nextService: string; rows: PmRow[] };
  entitlements: EntitlementRow[];
  spending: { total: string; rows: BarRow[]; costPerKm: string; km: string };
  generatedAt: string;
}

function identityFields(r: VehicleReport): Field[] {
  const v = r.vehicle;
  return [
    { label: 'Customer', value: v.customerName || v.pluspcustomer, sub: v.pluspcustomer },
    { label: 'Agreement', value: v.agreement || EM_DASH, sub: `${formatDate(v.warrantyStart)} – ${formatDate(v.warrantyEnd)}` },
    { label: 'Chassis', value: v.assetnum, sub: v.serialnum && v.serialnum !== v.assetnum ? v.serialnum : undefined },
    { label: 'Model', value: v.vehicleModel || EM_DASH },
  ];
}

function performanceFigures(r: VehicleReport, days: number): Figure[] {
  const p = r.parameters;
  return [
    figure({ label: 'Downtime', value: formatDecimal(p.downtimeDays), unit: 'days', tone: downtimeTone(p.downtimeDays, days) }),
    figure({ label: 'Comeback jobs', value: formatNumber(p.cbjCount), tone: toneFor(p.cbjCount, COUNT_LIMITS.watch, COUNT_LIMITS.action) }),
    figure({ label: 'Breakdowns', value: formatNumber(p.breakdownCount), tone: toneFor(p.breakdownCount, COUNT_LIMITS.watch, COUNT_LIMITS.action) }),
    figure({ label: 'Warranty repairs', value: formatNumber(p.warrantyRepairCount), note: 'Internal jobs', tone: 'neutral' }),
    figure({
      label: 'Average service wait', value: formatHours(p.avgWaitingHours), note: 'Queue ticket to CSA',
      tone: toneFor(p.avgWaitingHours, WAIT_HOURS_LIMITS.watch, WAIT_HOURS_LIMITS.action),
    }),
  ];
}

function maintenanceFigures(r: VehicleReport): Figure[] {
  const m = r.maintenance;
  return [
    figure({ label: 'Services', value: formatNumber(m.serviceCount), tone: 'neutral' }),
    figure({ label: 'Last service', value: formatDate(m.lastServiceDate), tone: 'neutral' }),
    figure({ label: 'Repairs', value: formatNumber(m.repairCount), tone: 'neutral' }),
    figure({ label: 'Last repair', value: formatDate(m.lastRepairDate), tone: 'neutral' }),
  ];
}

function scheduleView(r: VehicleReport): VehicleReportView['schedule'] {
  const s = r.schedule;
  return {
    overdue: s.serviceOverdue,
    statusLabel: s.serviceOverdue ? 'Service overdue' : 'On schedule',
    nextService: formatDate(s.nextServiceDate),
    rows: s.pmDetails.map(pm => ({
      pmnum: pm.pmnum,
      pkg: pm.servicePkgType || pm.description,
      wonum: pm.wonum ?? EM_DASH,
      woStatus: pm.woStatus ?? EM_DASH,
      lastDone: formatDate(pm.lastCompDate),
      nextDue: formatDate(pm.nextDueDate),
      mileage: pm.mileageReading ? formatKm(pm.mileageReading) : EM_DASH,
      overdue: pm.isOverdue,
    })),
  };
}

function entitlementRows(r: VehicleReport): EntitlementRow[] {
  return r.entitlements.map(e => ({
    code: e.opsCode,
    desc: e.opsDesc,
    total: formatNumber(e.quantity),
    used: formatNumber(e.usedQty),
    balance: formatNumber(e.balanceQty),
    usedPct: e.quantity > 0 ? Math.min(100, Math.max(0, (e.usedQty / e.quantity) * 100)) : 0,
    exhausted: e.quantity > 0 && e.balanceQty <= 0,
    period: `${formatDate(e.startDate)} – ${formatDate(e.endDate)}`,
  }));
}

function spendingView(r: VehicleReport): VehicleReportView['spending'] {
  const s = r.spending;
  return {
    total: formatMoney(s.totalCost),
    rows: barRows([
      { label: 'Contract billing', amount: s.contractBilling, value: formatMoney(s.contractBilling) },
      { label: 'Labour', amount: s.laborCost, value: formatMoney(s.laborCost), note: 'Work-order billing' },
      { label: 'Material', amount: s.materialCost, value: formatMoney(s.materialCost), note: 'Work-order billing' },
      { label: 'Miscellaneous', amount: s.miscCost, value: formatMoney(s.miscCost), note: 'DDE billing' },
    ]),
    costPerKm: s.costPerKm ? formatCostPerKm(s.costPerKm) : EM_DASH,
    km: s.mileageDelta ? `${formatKm(s.mileageDelta)} in period` : 'No mileage readings in period',
  };
}

function highlights(r: VehicleReport, days: number, uptime: number, tone: Tone): VehicleReportView['highlights'] {
  const p = r.parameters;
  const lines: VehicleReportView['highlights'] = [{
    tone,
    text: `Available ${formatPct(uptime)} of the ${days}-day period, with ${formatDecimal(p.downtimeDays)} workshop downtime days.`,
  }];
  if (r.schedule.serviceOverdue) {
    lines.push({ tone: 'action', text: 'Preventive service is overdue: book the vehicle in.' });
  } else if (r.schedule.nextServiceDate) {
    lines.push({ tone: 'good', text: `Servicing on schedule; next service due ${formatDate(r.schedule.nextServiceDate)}.` });
  }
  if (p.cbjCount > 0) lines.push({ tone: 'action', text: `${plural(p.cbjCount, 'comeback job')} in the period: check first-time fix.` });
  if (p.breakdownCount > 0) lines.push({ tone: 'watch', text: `${plural(p.breakdownCount, 'breakdown')} recorded in the period.` });
  const open = r.maintenance.outstandingJobs.length;
  if (open > 0) lines.push({ tone: 'neutral', text: `${plural(open, 'work order')} still open.` });
  lines.push({
    tone: 'neutral',
    text: r.spending.costPerKm
      ? `Billed ${formatMoney(r.spending.totalCost)} in the period, ${formatCostPerKm(r.spending.costPerKm)} per km.`
      : `Billed ${formatMoney(r.spending.totalCost)} in the period.`,
  });
  return lines;
}

export function buildVehicleView(r: VehicleReport): VehicleReportView {
  const days = periodDaysOf(r.period.startDate, r.period.endDate);
  const uptime = uptimePct(r.parameters.downtimeDays, days);
  const tone = downtimeTone(r.parameters.downtimeDays, days);
  return {
    title: r.vehicle.vehicleNo || r.vehicle.assetnum,
    description: r.vehicle.description,
    period: { start: formatDate(r.period.startDate), end: formatDate(r.period.endDate), days },
    contract: contractInfo(r.vehicle.salesType),
    group: classifyModel(r.vehicle.vehicleModel),
    modelCode: modelCodeOf(r.vehicle.vehicleModel),
    euro: normalizeEuroClass(r.vehicle.engineClass),
    identity: identityFields(r),
    uptime: { value: formatPct(uptime), pct: Math.round(uptime * 10) / 10, downtime: formatDecimal(r.parameters.downtimeDays), tone, toneLabel: TONE_LABEL[tone] },
    highlights: highlights(r, days, uptime, tone),
    performance: performanceFigures(r, days),
    maintenance: maintenanceFigures(r),
    outstandingJobs: r.maintenance.outstandingJobs.map(j => ({
      wonum: j.wonum, description: j.description, type: j.worktype, status: j.status, reported: formatDate(j.reportdate),
    })),
    recalls: r.maintenance.outstandingRecalls.map(c => ({ number: c.recallnumber, campaign: c.campaigncode, status: c.campaignstatus })),
    schedule: scheduleView(r),
    entitlements: entitlementRows(r),
    spending: spendingView(r),
    generatedAt: formatTimestamp(new Date(r.generatedAt).toISOString()),
  };
}
