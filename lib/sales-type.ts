import { CONTRACT_LABEL, isContractCode } from './portfolio/groups';

/** Human-readable label for a Maximo gb_salestype code. */
export function salesTypeLabel(code: string): string {
  return isContractCode(code) ? CONTRACT_LABEL[code] : code;
}
