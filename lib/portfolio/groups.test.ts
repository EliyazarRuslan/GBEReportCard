import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyModel, normalizeEuroClass, MAIN_GROUPS } from './groups';

test('maps Canter 10ft model codes to LDT 10ft', () => {
  assert.equal(classifyModel('FEA01ER3SDEA C/C'), 'LDT 10ft');
  assert.equal(classifyModel('FE83BEN2RDEA'), 'LDT 10ft');
  assert.equal(classifyModel('FB70BB4R1DE'), 'LDT 10ft');
  assert.equal(classifyModel('FB51'), 'LDT 10ft');
});

test('maps Canter 14ft model codes to LDT 14ft, longest prefix wins over FE8', () => {
  assert.equal(classifyModel('FEB21ER3SDEN C/C AMT'), 'LDT 14ft');
  assert.equal(classifyModel('FE84BG6SRDEA'), 'LDT 14ft');
  assert.equal(classifyModel('FE85DG6SRDEA'), 'LDT 14ft');
  assert.equal(classifyModel('FE639'), 'LDT 14ft');
  assert.equal(classifyModel('FECX1ER4SDEA'), 'LDT 14ft');
});

test('maps Fighter, Super Great and Rosa families', () => {
  assert.equal(classifyModel('FK62FMZ5RDEA C/C'), 'MDT');
  assert.equal(classifyModel('FM65FM6RDEC C/C'), 'MDT');
  assert.equal(classifyModel('FQ62F'), 'MDT');
  assert.equal(classifyModel('FP70HDR2VDEA C/C'), 'HDT Prime Mover');
  assert.equal(classifyModel('FV70HJR4VDEA C/C'), 'HDT FV');
  assert.equal(classifyModel('FS72H'), 'HDT FV');
  assert.equal(classifyModel('BE641JRMDEE AMT'), 'Rosa Bus');
});

test('anything else is Other, case and whitespace insensitive', () => {
  assert.equal(classifyModel('70C18HA8 C/C'), 'Other');
  assert.equal(classifyModel('ISUZU NPR'), 'Other');
  assert.equal(classifyModel(''), 'Other');
  assert.equal(classifyModel(null), 'Other');
  assert.equal(classifyModel('  fv70hj '), 'HDT FV');
});

test('Other is the last group in display order', () => {
  assert.equal(MAIN_GROUPS.at(-1), 'Other');
  assert.equal(MAIN_GROUPS[0], 'LDT 10ft');
});

test('normalizes Euro emission class', () => {
  assert.equal(normalizeEuroClass('E6'), 'E6');
  assert.equal(normalizeEuroClass(' e5 '), 'E5');
  assert.equal(normalizeEuroClass('EURO 4'), 'E4');
  assert.equal(normalizeEuroClass(null), '');
  assert.equal(normalizeEuroClass('X'), '');
});
