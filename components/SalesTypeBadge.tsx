import { ContractBadge } from './ui/primitives';

/** Contract type for a Maximo gb_salestype code (CM / CT / PP). */
export function SalesTypeBadge({ code }: { code: string }) {
  if (!code) return null;
  return <ContractBadge code={code} />;
}
