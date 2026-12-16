import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benchmarkCsv, vehiclesCsv } from './export';
import { buildBenchmark } from './benchmark';
import { scoreFleet } from './indicators';
import { kpi } from './fixtures';

const rows = [
  kpi({ uptimePct: 78.77, comebackJobs: 3, waitTickets: 1, avgWaitHours: 1, visits: 25, services: 3,
    km: 1000, kmPeriod: 9000, kmPerYear: 36500, costPerKm: 0.2, totalCost: 1800 }),
  kpi(),
];
const cells = (csv: string) => csv.split('\r\n').map(line => line.split(','));

test('vehicle export preserves exact column order, scores, contributions and skipped fields', () => {
  const [header, row, skipped] = cells(vehiclesCsv(rows, scoreFleet(rows)));
  assert.deepEqual(header, [
    'S/No.', 'Customer', 'Customer code', 'Vehicle No.', 'Chassis', 'Main Group', 'Model', 'Euro',
    'Contract Type', 'Agreement', 'Contract Start Date', 'Contract End Date', 'Uptime (days)', 'Uptime %',
    'Uptime Score', 'Uptime Health Score', 'Downtime (days)', 'Comeback Job', 'Comeback Score', 'Comeback Health Score',
    'Average Service Waiting Time (h)', 'Waiting Score', 'Waiting Health Score', 'No. of Service', 'No. of Visits',
    'Visits Score', 'Visits Health Score', 'Vehicle Health Index', 'Total Cost (SGD)', 'Contract Billing (SGD)',
    'Chargeable Billing (SGD)', 'Distance (km)', 'Mileage per year (km)', 'Cost/km (SGD)', 'Performance Indicator',
    'Indicator Band', 'Peer Group', 'Peers',
  ]);
  assert.equal(row.length, header.length);
  assert.deepEqual(row.slice(14, 28), ['78.77', '31.51', '0', '3', '50', '15.00', '1', '50', '5.00', '3', '25', '60', '12.00', '63.5']);
  assert.deepEqual(row.slice(31, 34), ['1000', '36500', '0.2']);
  assert.deepEqual(skipped.slice(20, 23), ['', '', '']);
  assert.equal(skipped[15], '44.44');
  assert.equal(skipped[27], '100.0');
});

test('benchmark export includes average health, visits and total annual mileage', () => {
  const [header, ...body] = cells(benchmarkCsv(buildBenchmark(rows)));
  assert.deepEqual(header.slice(3, 5), ['Uptime %', 'Health Index']);
  assert.equal(header[10], 'Visits / vehicle');
  assert.equal(header.at(-2), 'Total mileage per year (km)');
  for (const row of body) {
    assert.equal(row.length, header.length);
    assert.deepEqual([row[4], row[10], row.at(-2), row.at(-1)], ['81.8', '12.5', '36500', '0.2']);
  }
});

test('benchmark CSV rounds half points consistently with dashboard decimals', () => {
  const rows = [kpi({ waitTickets: 1, avgWaitHours: 0 }), kpi({ uptimePct: 99.25, waitTickets: 1, avgWaitHours: 0 })];
  const [, group] = cells(benchmarkCsv(buildBenchmark(rows)));
  assert.equal(group[4], '99.9');
});
