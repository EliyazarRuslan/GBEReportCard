import type { ContractCode, EuroClass, MainGroup } from './types';

export const MAIN_GROUPS: readonly MainGroup[] = [
  'LDT 10ft',
  'LDT 14ft',
  'MDT',
  'HDT Prime Mover',
  'HDT FV',
  'Rosa Bus',
  'Other',
];

export const CONTRACT_ORDER: readonly ContractCode[] = ['CM', 'CT', 'PP'];

export const CONTRACT_LABEL: Record<ContractCode, string> = { CM: 'MCP', CT: 'CMP', PP: 'PMP' };

export const CONTRACT_NAME: Record<ContractCode, string> = {
  CM: 'Maintenance contract',
  CT: 'Comprehensive contract',
  PP: 'Preventive maintenance',
};

export const EURO_CLASSES: readonly Exclude<EuroClass, ''>[] = ['E4', 'E5', 'E6'];

/**
 * Model-code prefixes from the grouping sheet. FBA (Canter CBU) is not on the
 * sheet; it is a 10ft Canter, so the FB family maps to LDT 10ft.
 * Longest prefix wins (FE84 → 14ft before FE8 → 10ft).
 */
const MODEL_PREFIXES: ReadonlyArray<readonly [string, MainGroup]> = ([
  ['FB51', 'LDT 10ft'],
  ['FB70', 'LDT 10ft'],
  ['FE83', 'LDT 10ft'],
  ['FEA', 'LDT 10ft'],
  ['FE8', 'LDT 10ft'],
  ['FB', 'LDT 10ft'],
  ['FEB', 'LDT 14ft'],
  ['FE639', 'LDT 14ft'],
  ['FE85', 'LDT 14ft'],
  ['FE84', 'LDT 14ft'],
  ['FEC', 'LDT 14ft'],
  ['FK', 'MDT'],
  ['FM', 'MDT'],
  ['FQ', 'MDT'],
  ['FP', 'HDT Prime Mover'],
  ['FV', 'HDT FV'],
  ['FS', 'HDT FV'],
  ['BE', 'Rosa Bus'],
] as const).slice().sort((a, b) => b[0].length - a[0].length);

/** Main group for a Maximo asset.gb_vehiclemodel value. */
export function classifyModel(vehicleModel: string | null | undefined): MainGroup {
  const code = (vehicleModel ?? '').trim().toUpperCase();
  if (!code) return 'Other';
  const match = MODEL_PREFIXES.find(([prefix]) => code.startsWith(prefix));
  return match ? match[1] : 'Other';
}

/** Short model code shown in tables: the first token of gb_vehiclemodel. */
export function modelCodeOf(vehicleModel: string | null | undefined): string {
  return (vehicleModel ?? '').trim().toUpperCase().split(/\s+/)[0] ?? '';
}

/** E4 / E5 / E6 from asset.gb_engineclass; '' when unknown. */
export function normalizeEuroClass(engineClass: string | null | undefined): EuroClass {
  const m = /([456])/.exec((engineClass ?? '').toUpperCase());
  if (!m || !/E/.test((engineClass ?? '').toUpperCase())) return '';
  return `E${m[1]}` as EuroClass;
}

export function isContractCode(value: string): value is ContractCode {
  return value === 'CM' || value === 'CT' || value === 'PP';
}
