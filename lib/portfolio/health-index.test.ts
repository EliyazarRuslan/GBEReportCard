import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthIndex, HEALTH_MEASURES } from './health-index';
import { kpi } from './fixtures';
import { buildBenchmark } from './benchmark';

const example = kpi({ uptimePct: 78.77, comebackJobs: 3, avgWaitHours: 1, waitTickets: 1, visits: 25 });
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, String(actual));

test('health weights total one and worked example retains unrounded contributions', () => {
  near(HEALTH_MEASURES.reduce((n, m) => n + m.weight, 0), 1);
  const { index, measures } = healthIndex(example);
  assert.deepEqual(measures.map(m => m.score), [78.77, 50, 50, 60]);
  measures.forEach((m, i) => near(m.contribution!, [31.508, 15, 5, 12][i]));
  near(index, 63.508);
  assert.equal(index.toFixed(1), '63.5');
});

test('all band boundaries and uptime clamp', () => {
  const scores = (field: keyof typeof example, values: number[], i: number) =>
    values.map(v => healthIndex({ ...example, [field]: v }).measures[i].score);
  assert.deepEqual(scores('uptimePct', [-1, 0, 93.2, 100, 101], 0), [0, 0, 93.2, 100, 100]);
  assert.deepEqual(scores('comebackJobs', [0, 1, 2, 3, 4], 1), [100, 90, 75, 50, 50]);
  assert.deepEqual(scores('avgWaitHours', [0, 0.2, 0.3, 0.4, 0.5, 0.9, 1, 2], 2), [100, 100, 90, 90, 85, 85, 50, 50]);
  assert.deepEqual(scores('visits', [0, 5, 6, 9, 10, 12, 13], 3), [100, 100, 90, 90, 80, 80, 60]);
});

test('missing tickets skip wait and redistribute its weight across contributions', () => {
  const { index, measures } = healthIndex({ ...example, waitTickets: 0 });
  assert.equal(measures[2].score, null);
  assert.equal(measures[2].contribution, null);
  near(measures[0].contribution!, 31.508 / 0.9);
  near(index, 58.508 / 0.9);
  near(measures.reduce((s, m) => s + (m.contribution ?? 0), 0), index);
});

test('group, contract and portfolio means give each vehicle one vote', () => {
  const b = buildBenchmark([example, kpi()]);
  for (const stats of [b.portfolio, b.groups[0].total, b.groups[0].byContract[0].stats]) {
    near(stats.healthIndex!, (63.508 + 100) / 2);
  }
  assert.equal(buildBenchmark([]).portfolio.healthIndex, null);
});
