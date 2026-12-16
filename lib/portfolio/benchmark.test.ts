import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, buildBenchmark } from './benchmark';
import { kpi } from './fixtures';

test('summarize of no vehicles is empty, not zero-filled', () => {
  const s = summarize([]);
  assert.equal(s.vehicles, 0);
  assert.equal(s.uptimePct, null);
  assert.equal(s.avgWaitHours, null);
  assert.equal(s.costPerKm, null);
});

test('summarize averages per vehicle and totals money', () => {
  const s = summarize([
    kpi({ uptimePct: 98, downtimeDays: 7.3, comebackJobs: 1, services: 4, visits: 2, contractBilling: 1000, chargeableBilling: 200, totalCost: 1200 }),
    kpi({ uptimePct: 96, downtimeDays: 14.6, comebackJobs: 3, services: 2, visits: 6, contractBilling: 3000, chargeableBilling: 600, totalCost: 3600 }),
  ]);
  assert.equal(s.vehicles, 2);
  assert.equal(s.uptimePct, 97);
  assert.equal(s.comebackJobs, 4);
  assert.equal(s.comebackPerVehicle, 2);
  assert.equal(s.servicesPerVehicle, 3);
  assert.equal(s.visitsPerVehicle, 4);
  assert.equal(s.totalCost, 4800);
  assert.equal(s.costPerVehicle, 2400);
  assert.equal(s.contractPerVehicle, 2000);
  assert.equal(s.chargeablePerVehicle, 400);
});

test('waiting time is weighted by tickets and ignores vehicles without tickets', () => {
  const s = summarize([
    kpi({ avgWaitHours: 1, waitTickets: 3 }),
    kpi({ avgWaitHours: 5, waitTickets: 1 }),
    kpi({ avgWaitHours: null, waitTickets: 0 }),
  ]);
  assert.equal(s.avgWaitHours, 2);
  assert.equal(s.waitTickets, 4);
});

test('cost per km is fleet cost over extrapolated period km, only for vehicles with mileage', () => {
  const s = summarize([
    kpi({ totalCost: 1000, km: 5000, kmPeriod: 10_000, kmPerYear: 40_000, costPerKm: 0.1 }),
    kpi({ totalCost: 3000, km: 5000, kmPeriod: 30_000, kmPerYear: 120_000, costPerKm: 0.1 }),
    kpi({ totalCost: 9999, km: null, costPerKm: null }),
  ]);
  assert.equal(s.costPerKm, 0.1);
  assert.equal(s.kmPerYear, 160_000);
  assert.equal(s.vehiclesWithKm, 2);
});

test('benchmark groups by main group in display order, then contract MCP/CMP/PMP', () => {
  const rows = [
    kpi({ mainGroup: 'MDT', contract: 'PP' }),
    kpi({ mainGroup: 'LDT 14ft', contract: 'PP' }),
    kpi({ mainGroup: 'LDT 14ft', contract: 'CM' }),
    kpi({ mainGroup: 'LDT 14ft', contract: 'CM' }),
    kpi({ mainGroup: 'Other', contract: 'CT' }),
  ];
  const b = buildBenchmark(rows);
  assert.deepEqual(b.groups.map(g => g.mainGroup), ['LDT 14ft', 'MDT', 'Other']);
  const ldt14 = b.groups[0];
  assert.equal(ldt14.total.vehicles, 3);
  assert.deepEqual(ldt14.byContract.map(c => [c.contract, c.stats.vehicles]), [['CM', 2], ['PP', 1]]);
  assert.equal(b.portfolio.vehicles, 5);
});
