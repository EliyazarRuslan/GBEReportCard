import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countVisits, summarizeVisits } from './workshop';

const first = new Date('2026-01-01');
const second = new Date('2026-01-02');
const wo = (km: number | string | null, reportdate: Date | null = first, actfinish: Date | null = second, worktype = 'REPAIR') =>
  ({ worktype, gb_mileagereading: km === null ? null : String(km), reportdate, actfinish });

test('29 work orders across services and other work represent 15 visits and 3 services', () => {
  const readings = [
    176319, 176319, 176319, 187776, 189241, 189241, 193159, 193158, 193682, 193682,
    193158, 193682, 195916, 195916, 195916, 197714, 197714, 197714, 198439, 199994,
    199994, 201077, 206309, 212829, 226274, 226274, 226275, 234195, 234897,
  ];
  const rows = readings.map((km, i) => [10, 19, 27].includes(i) ? wo(km, first, first, 'SERVICE') : wo(km));
  assert.deepEqual(summarizeVisits(rows), {
    visitCount: 15, serviceCount: 3, lastServiceDate: first, lastVisitDate: second,
  });
});

test('100 km joins the lowest reading, 101 splits and intermediate readings do not extend the window', () => {
  assert.equal(countVisits([wo(1100), wo(1000)]), 1);
  assert.equal(countVisits([wo(1000), wo(1101)]), 2);
  assert.equal(countVisits([wo(1060), wo(1120), wo(1000)]), 2);
  assert.equal(countVisits([]), 0);
});

test('absorb any reading day, dedupe other UTC days and count undated orders individually', () => {
  const late = new Date('2026-01-02T01:00:00+08:00');
  assert.equal(countVisits([wo(null, late), wo(1000, first), wo('bad', null), wo(0, second), wo(-1, second)]), 2);
  assert.equal(countVisits([wo(null, null, null), wo('', null, null)]), 2);
  assert.equal(countVisits([wo(1000), wo(1050, second), wo(null, second)]), 1);
});

test('services cannot outnumber visits when several service days are absorbed by one visit', () => {
  const rows = [wo(1000), wo(1050, second), wo(null, first, first, 'SERVICE'), wo(null, second, second, 'SERVICE')];
  assert.equal(summarizeVisits(rows).serviceCount, 1);
});
