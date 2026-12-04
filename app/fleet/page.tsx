'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { fetchJson } from '../../lib/fetch-json';
import { formatNumber } from '../../lib/format';
import { paginate } from '../../lib/paging';
import { ReportError } from '../../components/ReportStates';
import { Pager } from '../../components/ui/Pager';
import { ContractBadge, SectionHeading, Skeleton } from '../../components/ui/primitives';

interface FleetCustomer {
  pluspcustomer: string;
  customerName: string;
  vehicleCount: number;
  mcpCount: number;
  cmpCount: number;
  pmpCount: number;
}

const DEFAULT_PAGE_SIZE = 25;

const CONTRACT_COLUMNS = [
  { code: 'CM', key: 'mcpCount' },
  { code: 'CT', key: 'cmpCount' },
  { code: 'PP', key: 'pmpCount' },
] as const;

function FleetTableSkeleton() {
  return (
    <div className="space-y-3 px-6 py-6" aria-busy="true" aria-label="Loading fleet customers">
      {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
    </div>
  );
}

export default function FleetListPage() {
  const { data, error, isLoading } = useSWR<FleetCustomer[]>('/api/fleet', fetchJson);
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  // Back to page 1 whenever the search or page size changes: derived from a key, no effect needed.
  const viewKey = `${query}|${pageSize}`;
  const [paging, setPaging] = useState({ viewKey, page: 0 });
  const setPage = (page: number) => setPaging({ viewKey, page });

  const customers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = data ?? [];
    const matched = q
      ? all.filter(c => c.customerName.toLowerCase().includes(q) || c.pluspcustomer.toLowerCase().includes(q))
      : all;
    return [...matched].sort((a, b) => b.vehicleCount - a.vehicleCount);
  }, [data, query]);

  const totalVehicles = (data ?? []).reduce((s, c) => s + c.vehicleCount, 0);
  // Bars share one scale across pages so a customer's bar never changes length when paging.
  const maxVehicles = Math.max(1, ...customers.map(c => c.vehicleCount));
  const slice = paginate(customers, paging.viewKey === viewKey ? paging.page : 0, pageSize);

  if (error) return <ReportError message="Failed to load fleet customers" />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="caption uppercase tracking-[0.14em] text-brass-text">Fleet reports</p>
          <h1 className="figure mt-2 text-[36px] font-semibold leading-[42px] text-ink">Fleet customers</h1>
          <p className="mt-1 text-sm text-ink-3">Customers with more than one vehicle on an active MCP, CMP or PMP agreement.</p>
        </div>
        <dl className="flex gap-10">
          <div>
            <dt className="caption">Customers</dt>
            <dd className="figure mt-1 text-[28px] font-semibold leading-8 text-ink">{isLoading ? '—' : formatNumber(data?.length ?? 0)}</dd>
          </div>
          <div>
            <dt className="caption">Vehicles</dt>
            <dd className="figure mt-1 text-[28px] font-semibold leading-8 text-ink">{isLoading ? '—' : formatNumber(totalVehicles)}</dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="fleet-heading" className="sheet overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5 sm:px-6">
          <SectionHeading id="fleet-heading" title="Customers by fleet size" meta="Select a customer to open its fleet report card." />
          <label className="w-full sm:w-72">
            <span className="sr-only">Search customers</span>
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search name or code"
              className="h-9 w-full rounded-[var(--radius-control)] border border-rule bg-sheet px-3 text-sm text-ink placeholder:text-ink-4 focus:border-brass focus:outline-none"
            />
          </label>
        </div>
        {isLoading ? <FleetTableSkeleton /> : (
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
              <caption className="sr-only">Fleet customers with vehicle counts by contract type</caption>
              <thead>
                <tr className="text-xs text-ink-3">
                  <th scope="col" className="border-b border-rule px-5 pb-2 font-medium sm:px-6">Customer</th>
                  <th scope="col" className="w-[34%] border-b border-rule pb-2 pr-4 font-medium">Vehicles</th>
                  {CONTRACT_COLUMNS.map(c => (
                    <th key={c.code} scope="col" className="border-b border-rule pb-2 pr-4 text-right font-medium">
                      <ContractBadge code={c.code} />
                    </th>
                  ))}
                  <th scope="col" className="border-b border-rule pb-2 pr-6"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {slice.rows.map(c => (
                  <tr key={c.pluspcustomer} className="group">
                    <th scope="row" className="border-b border-rule-soft px-5 py-3 font-normal group-hover:bg-wash sm:px-6">
                      <Link href={`/fleet/${encodeURIComponent(c.pluspcustomer)}`} className="block min-w-0">
                        <span className="block truncate font-semibold text-ink group-hover:text-brass-text">{c.customerName || c.pluspcustomer}</span>
                        <span className="block text-xs text-ink-3">{c.pluspcustomer}</span>
                      </Link>
                    </th>
                    <td className="border-b border-rule-soft py-3 pr-4 group-hover:bg-wash">
                      <div className="flex items-center gap-3">
                        <div className="relative h-2.5 flex-1" aria-hidden>
                          <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-steel" style={{ width: `${Math.max(2, (c.vehicleCount / maxVehicles) * 100)}%` }} />
                        </div>
                        <span className="num w-10 text-right font-semibold text-ink">{formatNumber(c.vehicleCount)}</span>
                      </div>
                    </td>
                    {CONTRACT_COLUMNS.map(col => (
                      <td key={col.code} className="num border-b border-rule-soft py-3 pr-4 text-right text-ink-2 group-hover:bg-wash">
                        {c[col.key] > 0 ? formatNumber(c[col.key]) : <span className="text-ink-4">—</span>}
                      </td>
                    ))}
                    <td className="border-b border-rule-soft py-3 pr-6 text-right text-brass-text group-hover:bg-wash" aria-hidden>→</td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr><td colSpan={6} className="px-6 py-10 text-center text-sm text-ink-3">No customers match “{query}”.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && customers.length > 0 && (
          <Pager slice={slice} pageSize={pageSize} onPage={setPage} onPageSize={setPageSize} noun="customers" />
        )}
      </section>
    </div>
  );
}
