import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FleetReport, VehicleReport } from '../aggregator';
import { buildFleetSummary } from '../aggregator';
import { barRows, downtimeTone, periodDaysOf, uptimePct } from './shared';
import { buildVehicleView } from './vehicle-view';
import { buildFleetView } from './fleet-view';

const START = new Date('2025-12-04T00:00:00Z');
const END = new Date('2026-12-04T00:00:00Z');

function vehicleReport(overrides: {
  assetnum?: string; vehicleNo?: string; downtimeDays?: number; cbj?: number; breakdowns?: number;
  overdue?: boolean; salesType?: 'CM' | 'CT' | 'PP' | ''; costPerKm?: number | null;
} = {}): VehicleReport {
  return {
    vehicle: {
      assetnum: overrides.assetnum ?? 'FEA21BA35208', vehicleNo: overrides.vehicleNo ?? 'YR2781A',
      description: 'MITSUBISHI CANTER', serialnum: '', pluspcustomer: 'C1', customerName: 'ACME PTE LTD',
      agreement: 'ECVMCP-1', salesType: overrides.salesType ?? 'CM', warrantyStart: START, warrantyEnd: END,
      vehicleModel: 'FEB21ER4SDEN CBU MT', engineClass: 'E6',
    },
    period: { startDate: START, endDate: END },
    parameters: {
      downtimeDays: overrides.downtimeDays ?? 0, downtimeHours: 0, cbjCount: overrides.cbj ?? 0,
      breakdownCount: overrides.breakdowns ?? 0, warrantyRepairCount: 0, avgWaitingHours: 0.3,
    },
    maintenance: { serviceCount: 1, lastServiceDate: START, visitCount: 2, lastVisitDate: END, outstandingJobs: [], outstandingRecalls: [] },
    schedule: { serviceOverdue: overrides.overdue ?? false, nextServiceDate: END, pmDetails: [] },
    entitlements: [],
    spending: {
      contractBilling: 1000, laborCost: 500, materialCost: -20, miscCost: 0, totalCost: 1480,
      mileageStart: 0, mileageEnd: 10_000, mileageDelta: 10_000, mileagePerYear: overrides.costPerKm === null ? null : 48_200, costPerKm: overrides.costPerKm === undefined ? 0.15 : overrides.costPerKm,
    },
    generatedAt: END,
  } as VehicleReport;
}

function fleetReport(vehicles: VehicleReport[]): FleetReport {
  return {
    customer: 'C1', customerName: 'ACME LOGISTICS SERVICES PTE LTD', vehicleCount: vehicles.length,
    period: { startDate: START, endDate: END }, vehicles, summary: buildFleetSummary(vehicles), generatedAt: END,
  };
}

test('downtime tone scales the yearly limits to the period', () => {
  assert.equal(periodDaysOf(START, END), 365);
  assert.equal(downtimeTone(24, 365), 'good');
  assert.equal(downtimeTone(24.5, 365), 'watch');
  assert.equal(downtimeTone(50.5, 365), 'action');
  assert.equal(downtimeTone(13, 182), 'watch');
  assert.equal(uptimePct(36.5, 365), 90);
  assert.equal(uptimePct(400, 365), 0);
});

test('bars are zero-based and credit notes draw no bar', () => {
  const rows = barRows([
    { label: 'a', amount: 200, value: '200' },
    { label: 'b', amount: 50, value: '50' },
    { label: 'c', amount: -10, value: '-10' },
    { label: 'd', amount: 0, value: '0' },
  ]);
  assert.deepEqual(rows.map(r => r.pct), [100, 25, 0, 0]);
});

test('vehicle view formats identity, uptime and flags', () => {
  const v = buildVehicleView(vehicleReport({ downtimeDays: 207.7, cbj: 2, overdue: true }));
  assert.equal(v.title, 'YR2781A');
  assert.equal(v.period.start, '04 Dec 2025');
  assert.equal(v.period.days, 365);
  assert.equal(v.uptime.value, '43.1%');
  assert.equal(v.uptime.tone, 'action');
  assert.equal(v.contract?.label, 'MCP');
  assert.equal(v.group, 'LDT 14ft');
  assert.equal(v.euro, 'E6');
  assert.equal(v.performance[0].toneLabel, 'Action needed');
  assert.equal(v.performance[1].tone, 'watch');
  assert.ok(v.highlights.some(h => h.tone === 'action' && h.text.includes('overdue')));
  assert.ok(v.highlights.some(h => h.text.includes('2 comeback jobs')));
  assert.equal(v.spending.km, '48,200 km per year (extrapolated)');
  assert.deepEqual(v.maintenance.slice(-2).map(m => [m.label, m.value]), [['Visits', '2'], ['Last visit', '04 Dec 2026']]);
  assert.doesNotMatch(JSON.stringify(v), /health.?index/i);
  assert.equal(v.spending.total, 'SGD 1,480.00');
  assert.equal(v.spending.costPerKm, 'SGD 0.15');
});

test('vehicle view handles missing mileage and contract', () => {
  const v = buildVehicleView(vehicleReport({ costPerKm: null, salesType: '' }));
  assert.equal(v.spending.costPerKm, '—');
  assert.equal(v.spending.km, 'Not enough reliable mileage readings in period');
  assert.equal(v.contract, null);
  assert.equal(v.uptime.toneLabel, 'On target');
});

test('fleet view sorts by downtime, judges counts per vehicle and maps assets to plates', () => {
  const fleet = buildFleetView(fleetReport([
    vehicleReport({ assetnum: 'A1', vehicleNo: 'P1', downtimeDays: 5, breakdowns: 2 }),
    vehicleReport({ assetnum: 'A2', vehicleNo: 'P2', downtimeDays: 60, overdue: true, salesType: 'CT' }),
    vehicleReport({ assetnum: 'A3', vehicleNo: 'P3', downtimeDays: 30 }),
  ]));
  assert.deepEqual(fleet.vehicles.map(r => r.vehicle), ['P2', 'P3', 'P1']);
  assert.deepEqual(fleet.vehicles.map(r => r.tone), ['action', 'watch', 'good']);
  assert.equal(fleet.vehicles[0].visits, '2');
  assert.equal(fleet.figures.find(f => f.label === 'Visits')?.value, '6');
  assert.doesNotMatch(JSON.stringify(fleet), /health.?index/i);
  assert.equal(fleet.longTitle, true);
  assert.deepEqual(fleet.contractMix.map(c => `${c.label} ${c.count}`), ['MCP 2', 'CMP 1']);
  const breakdowns = fleet.figures.find(f => f.label === 'Breakdowns')!;
  assert.equal(breakdowns.tone, 'watch');
  assert.equal(breakdowns.note, '0.67 per vehicle');
  assert.deepEqual(fleet.attention.map(a => `${a.flag}:${a.vehicle}`), ['Highest downtime:P2', 'Service overdue:P2']);
  assert.equal(fleet.uptime.value, `${(((365 - 5) + (365 - 60) + (365 - 30)) / 3 / 365 * 100).toFixed(1)}%`);
});

test('zero billing per km remains a price in both PDF views', () => {
  const report = vehicleReport({ costPerKm: 0 });
  assert.equal(buildVehicleView(report).spending.costPerKm, 'SGD 0.00');
  assert.equal(buildFleetView(fleetReport([report])).spending.costPerKm, 'SGD 0.00');
});
