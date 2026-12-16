import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vehicleCommentary } from './commentary';
import { scoreFleet } from './indicators';
import { kpi } from './fixtures';

const asOf = new Date('2026-12-04T00:00:00Z');

function fleetWith(target: Parameters<typeof kpi>[0]) {
  const peers = Array.from({ length: 6 }, () =>
    kpi({ mainGroup: 'MDT', contract: 'PP', uptimePct: 98, visits: 2, totalCost: 2000, km: 10_000, kmPeriod: 20_000, kmPerYear: 20_000, costPerKm: 0.1 }));
  const v = kpi({ mainGroup: 'MDT', contract: 'PP', ...target });
  const scores = scoreFleet([...peers, v]);
  return vehicleCommentary(v, scores.get(v.assetnum)!, asOf);
}

test('calls out uptime below peers with the gap in points', () => {
  const lines = fleetWith({ uptimePct: 94.5, visits: 2, km: 10_000, kmPeriod: 20_000, kmPerYear: 20_000, totalCost: 2000, costPerKm: 0.1 });
  assert.ok(lines.some(l => l.tone === 'bad' && /94\.5%/.test(l.text) && /3\.0 pts below/.test(l.text)), JSON.stringify(lines));
});

test('reports comeback jobs with the peer average', () => {
  const lines = fleetWith({ uptimePct: 98, comebackJobs: 2, km: 10_000, kmPeriod: 20_000, kmPerYear: 20_000, totalCost: 2000, costPerKm: 0.1 });
  assert.ok(lines.some(l => l.tone === 'bad' && /2 comeback jobs/.test(l.text)), JSON.stringify(lines));
});

test('flags missing mileage instead of inventing cost per km', () => {
  const lines = fleetWith({ uptimePct: 98, km: null, costPerKm: null });
  assert.ok(lines.some(l => /Not enough reliable mileage/.test(l.text)), JSON.stringify(lines));
});

test('flags cost per km well above peers', () => {
  const lines = fleetWith({ uptimePct: 98, km: 5_000, kmPeriod: 10_000, kmPerYear: 10_000, totalCost: 2000, costPerKm: 0.2 });
  assert.ok(lines.some(l => l.tone === 'bad' && /Cost\/km/.test(l.text) && /above peers/.test(l.text)), JSON.stringify(lines));
});

test('flags a contract ending within 90 days', () => {
  const lines = fleetWith({ uptimePct: 98, contractEnd: '2027-01-15T00:00:00.000Z' });
  assert.ok(lines.some(l => /Contract ends 15 Jan 2027/.test(l.text)), JSON.stringify(lines));
});

test('a clean vehicle gets a positive line', () => {
  const lines = fleetWith({ uptimePct: 100, visits: 0, km: 10_000, kmPeriod: 20_000, kmPerYear: 20_000, totalCost: 1000, costPerKm: 0.05 });
  assert.ok(lines.some(l => l.tone === 'good'), JSON.stringify(lines));
  assert.ok(!lines.some(l => l.tone === 'bad'), JSON.stringify(lines));
});
