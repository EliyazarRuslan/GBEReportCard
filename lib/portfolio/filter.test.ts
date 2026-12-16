import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyFilters, sortRows, isFiltered, EMPTY_FILTERS } from './filter';
import { scoreFleet } from './indicators';
import { kpi } from './fixtures';

const rows = [
  kpi({ vehicleNo: 'GBA1', customerName: 'Acme Logistics', mainGroup: 'MDT', contract: 'PP', euroClass: 'E6', costPerKm: 0.3 }),
  kpi({ vehicleNo: 'GBB2', customerName: 'Beta Movers', mainGroup: 'LDT 14ft', contract: 'CM', euroClass: 'E5', costPerKm: null }),
  kpi({ vehicleNo: 'GBC3', customerName: 'Acme Logistics', mainGroup: 'LDT 14ft', contract: 'PP', euroClass: 'E6', costPerKm: 0.1 }),
];
const scores = scoreFleet(rows);

test('no filters returns everything', () => {
  assert.equal(applyFilters(rows, EMPTY_FILTERS, scores).length, 3);
  assert.equal(isFiltered(EMPTY_FILTERS), false);
});

test('search matches customer and vehicle number, case-insensitive', () => {
  assert.equal(applyFilters(rows, { ...EMPTY_FILTERS, search: 'acme' }, scores).length, 2);
  assert.equal(applyFilters(rows, { ...EMPTY_FILTERS, search: 'gbb2' }, scores).length, 1);
});

test('dimension filters combine', () => {
  const r = applyFilters(rows, { ...EMPTY_FILTERS, group: 'LDT 14ft', contract: 'PP', euro: 'E6' }, scores);
  assert.deepEqual(r.map(x => x.vehicleNo), ['GBC3']);
  assert.equal(isFiltered({ ...EMPTY_FILTERS, euro: 'E6' }), true);
});

test('sort puts missing values last in both directions', () => {
  assert.deepEqual(sortRows(rows, { key: 'costPerKm', dir: 'asc' }, scores).map(r => r.vehicleNo), ['GBC3', 'GBA1', 'GBB2']);
  assert.deepEqual(sortRows(rows, { key: 'costPerKm', dir: 'desc' }, scores).map(r => r.vehicleNo), ['GBA1', 'GBC3', 'GBB2']);
});

test('sort by text is locale-aware and does not mutate the input', () => {
  const before = rows.map(r => r.vehicleNo);
  assert.deepEqual(sortRows(rows, { key: 'customerName', dir: 'asc' }, scores).map(r => r.vehicleNo), ['GBA1', 'GBC3', 'GBB2']);
  assert.deepEqual(rows.map(r => r.vehicleNo), before);
});

test('sort health independently of the peer indicator', () => {
  const high = kpi();
  const low = kpi({ visits: 25 });
  const rows = [high, low];
  assert.deepEqual(sortRows(rows, { key: 'healthIndex', dir: 'asc' }, new Map()), [low, high]);
});
