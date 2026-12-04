import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreFleet, bandFor, MIN_PEERS } from './indicators';
import { kpi } from './fixtures';

function peers(n: number, overrides = {}) {
  return Array.from({ length: n }, () => kpi({ mainGroup: 'MDT', contract: 'PP', uptimePct: 98, ...overrides }));
}

test('a vehicle identical to all peers scores on par (50)', () => {
  const rows = peers(6);
  const scores = scoreFleet(rows);
  const s = scores.get(rows[0].assetnum)!;
  assert.equal(s.score, 50);
  assert.equal(s.band, 'on-par');
  assert.equal(s.peer.scope, 'group-contract');
  assert.equal(s.peer.count, 6);
});

test('worst uptime and most comebacks in the peer set lags; best leads', () => {
  const rows = peers(8);
  const worst = kpi({ mainGroup: 'MDT', contract: 'PP', uptimePct: 80, comebackJobs: 4, repairs: 9 });
  const best = kpi({ mainGroup: 'MDT', contract: 'PP', uptimePct: 100, comebackJobs: 0, repairs: 0 });
  rows.forEach(r => { r.repairs = 3; r.comebackJobs = 1; });
  const scores = scoreFleet([...rows, worst, best]);
  assert.equal(scores.get(worst.assetnum)!.band, 'lagging');
  assert.equal(scores.get(best.assetnum)!.band, 'leading');
  assert.ok(scores.get(worst.assetnum)!.metrics.uptimePct!.score < 0.1);
  assert.equal(scores.get(worst.assetnum)!.metrics.uptimePct!.flag, 'weak');
});

test('falls back to main-group peers when group x contract is too small', () => {
  const rows = [...peers(MIN_PEERS), kpi({ mainGroup: 'MDT', contract: 'CM', uptimePct: 98 })];
  const s = scoreFleet(rows).get(rows.at(-1)!.assetnum)!;
  assert.equal(s.peer.scope, 'group');
  assert.equal(s.peer.count, MIN_PEERS + 1);
});

test('falls back to the whole portfolio when the group is too small', () => {
  const rows = [...peers(MIN_PEERS), kpi({ mainGroup: 'Rosa Bus', contract: 'CM' })];
  const s = scoreFleet(rows).get(rows.at(-1)!.assetnum)!;
  assert.equal(s.peer.scope, 'portfolio');
});

test('metrics without data are skipped, not scored as zero', () => {
  const rows = peers(6);
  const s = scoreFleet(rows).get(rows[0].assetnum)!;
  assert.equal(s.metrics.costPerKm, undefined);
  assert.equal(s.metrics.avgWaitHours, undefined);
  assert.ok(s.metrics.uptimePct);
});

test('peer averages are reported for commentary', () => {
  const rows = [...peers(5, { comebackJobs: 0 }), kpi({ mainGroup: 'MDT', contract: 'PP', uptimePct: 98, comebackJobs: 6 })];
  const s = scoreFleet(rows).get(rows.at(-1)!.assetnum)!;
  assert.equal(s.metrics.comebackJobs!.peerAvg, 1);
});

test('band thresholds', () => {
  assert.equal(bandFor(80), 'leading');
  assert.equal(bandFor(65), 'leading');
  assert.equal(bandFor(50), 'on-par');
  assert.equal(bandFor(35), 'on-par');
  assert.equal(bandFor(34.9), 'lagging');
});
