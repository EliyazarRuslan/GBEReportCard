import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginate } from './paging';

const rows = Array.from({ length: 53 }, (_, i) => i + 1);

test('slices the requested page with one-based bounds', () => {
  const p = paginate(rows, 1, 25);
  assert.deepEqual([p.page, p.pages, p.from, p.to, p.total], [1, 3, 26, 50, 53]);
  assert.equal(p.rows[0], 26);
});

test('last page is partial', () => {
  const p = paginate(rows, 2, 25);
  assert.deepEqual([p.from, p.to, p.rows.length], [51, 53, 3]);
});

test('clamps out-of-range pages and bad sizes', () => {
  assert.equal(paginate(rows, 99, 25).page, 2);
  assert.equal(paginate(rows, -3, 25).page, 0);
  assert.equal(paginate(rows, 0, 0).rows.length, 1);
});

test('empty input gives one empty page', () => {
  const p = paginate([], 4, 25);
  assert.deepEqual([p.page, p.pages, p.from, p.to, p.total, p.rows.length], [0, 1, 0, 0, 0, 0]);
});
