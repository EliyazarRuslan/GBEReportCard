import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HealthReference } from '../../components/portfolio/HealthReference';
import { HeadlineStrip } from '../../components/portfolio/HeadlineStrip';
import { VEHICLE_COLUMNS } from '../../components/portfolio/vehicleColumns';
import { BenchmarkSection } from '../../components/portfolio/BenchmarkSection';
import { buildBenchmark } from './benchmark';
import { kpi } from './fixtures';
import type { PortfolioReport } from './types';

const vehicle = kpi({ uptimePct: 78.77, visits: 25, comebackJobs: 3, avgWaitHours: 1, waitTickets: 1 });
const report: PortfolioReport = {
  vehicles: [vehicle], dataNotes: { lastComebackCoded: null }, generatedAt: '2026-01-01',
  period: { startDate: '2025-01-01', endDate: '2026-01-01', days: 365 },
};
const benchmark = buildBenchmark(report.vehicles);
const portfolio = buildBenchmark([vehicle, kpi()]).portfolio;

test('health sits by performance with accessible scores and annualised mileage in the cost cell', () => {
  const i = VEHICLE_COLUMNS.findIndex(c => c.key === 'score');
  const column = VEHICLE_COLUMNS[i + 1];
  assert.equal(column?.key, 'healthIndex');
  const cell = renderToStaticMarkup(column.render(vehicle, undefined));
  assert.match(cell, /63\.5/);
  assert.match(cell, /78\.77.*50.*50.*60/);
  const cost = VEHICLE_COLUMNS.find(c => c.key === 'costPerKm')!;
  const priced = kpi({ costPerKm: 0.1, km: 5000, kmPeriod: 20000, kmPerYear: 40000 });
  assert.match(renderToStaticMarkup(cost.render(priced, undefined)), /40,000 km per year/);
});

test('headline shows selection average and point delta, benchmark shows health and visits', () => {
  const strip = renderToStaticMarkup(createElement(HeadlineStrip, {
    report, stats: benchmark.portfolio, baseline: portfolio, contractMix: report.vehicles,
  }));
  assert.match(strip, /Health index.*63\.5.*18\.2 pts/);
  const table = renderToStaticMarkup(createElement(BenchmarkSection, { report, benchmark, portfolio, filtered: true }));
  assert.match(table, /Health index/);
  assert.match(table, /Visits \/ vehicle/);
  assert.match(table, /63\.5/);
});

test('reference panel starts collapsed and explains all four scoring rules', () => {
  const panel = renderToStaticMarkup(createElement(HealthReference));
  assert.match(panel, /<details[^>]*>/);
  assert.doesNotMatch(panel, /<details[^>]*open/);
  assert.match(panel, /How the health index is scored/);
  assert.equal(panel.match(/<table/g)?.length, 4);
  assert.match(panel, /40%.*30%.*10%.*20%/);
  assert.match(panel, /0\.3 to under 0\.5/);
  assert.match(panel, /10–12/);
});
