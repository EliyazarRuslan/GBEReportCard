import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extrapolateMileage, periodDaysOf } from './mileage';

const start = new Date('2026-01-01');
const end = new Date('2026-01-11');
const reading = (mileage: number, reportdate: Date | null, actfinish = end) => ({ mileage, reportdate, actfinish });

test('use check-in times, falling back to finish times, and scale the rate to report days', () => {
  const rows = [reading(2000, null), reading(1000, start, new Date('2026-01-15'))];
  assert.deepEqual(extrapolateMileage(rows, 90, 1800), {
    mileageStart: 1000, mileageEnd: 2000, mileageDelta: 1000, mileagePerYear: 36500, kmPeriod: 9000, costPerKm: 0.2,
  });
  assert.equal(extrapolateMileage(rows, 365, 1800).costPerKm, 0.05);
  assert.equal(periodDaysOf(start, end), 10);
  assert.equal(periodDaysOf(start, start), 1);
  assert.equal(rows[0].mileage, 2000);
});

test('discard earlier spikes and round only the yearly value and final price', () => {
  const rows = [reading(99999, start), reading(1000, new Date('2026-01-03T12:00Z')), reading(1500, end)];
  const result = extrapolateMileage(rows, 90, 1000);
  assert.equal(result.mileageStart, 1000);
  assert.equal(result.mileagePerYear, 24333);
  assert.ok(Math.abs(result.kmPeriod! - 6000) < 1e-8);
  assert.equal(result.costPerKm, 0.17);
});

test('need over 100 km and at least a full day between valid readings', () => {
  const one = reading(1000, start);
  for (const rows of [[], [one], [one, reading(1100, end)], [one, reading(2000, new Date('2026-01-01T23:59Z'))]]) {
    const m = extrapolateMileage(rows, 365, 500);
    assert.deepEqual([m.mileagePerYear, m.kmPeriod, m.costPerKm], [null, null, null]);
  }
  assert.equal(extrapolateMileage([one, reading(1101, new Date('2026-01-02'))], 365, 0).costPerKm, 0);
});

test('readings implying more than 1,000 km a day are odometer typos, so nothing is extrapolated', () => {
  const typo = extrapolateMileage([reading(10_000, start), reading(60_000, end)], 365, 500);
  assert.deepEqual([typo.mileagePerYear, typo.kmPeriod, typo.costPerKm], [null, null, null]);
  assert.equal(typo.mileageDelta, 50_000);
  const plausible = extrapolateMileage([reading(10_000, start), reading(20_000, end)], 365, 500);
  assert.equal(plausible.mileagePerYear, 365_000);
});
