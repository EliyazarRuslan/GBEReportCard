import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from './csv';

test('quotes commas, quotes and newlines', () => {
  assert.equal(toCsv(['a', 'b'], [['x,y', 'say "hi"']]), 'a,b\r\n"x,y","say ""hi"""');
});

test('empty for null, numbers raw', () => {
  assert.equal(toCsv(['n', 'v'], [[null, 1.5], [undefined, NaN]]), 'n,v\r\n,1.5\r\n,');
});

test('neutralizes formula injection in text cells', () => {
  assert.equal(toCsv(['c'], [['=HYPERLINK("x")']]), 'c\r\n"\'=HYPERLINK(""x"")"');
  assert.equal(toCsv(['c'], [['-5']]), "c\r\n'-5");
});
