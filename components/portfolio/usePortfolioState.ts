'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { EMPTY_FILTERS, type PortfolioFilters } from '../../lib/portfolio/filter';
import { EURO_CLASSES, MAIN_GROUPS, isContractCode } from '../../lib/portfolio/groups';
import type { Band } from '../../lib/portfolio/indicators';
import type { MainGroup } from '../../lib/portfolio/types';
import { defaultReportPeriod, type ReportPeriod } from '../../lib/report-period';

const BANDS: readonly Band[] = ['leading', 'on-par', 'lagging'];

function parseDate(v: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function readFilters(params: URLSearchParams): PortfolioFilters {
  const group = params.get('group');
  const contract = params.get('contract') ?? '';
  const euro = params.get('euro');
  const band = params.get('band');
  return {
    search: params.get('q') ?? '',
    group: MAIN_GROUPS.includes(group as MainGroup) ? (group as MainGroup) : 'all',
    contract: isContractCode(contract) ? contract : 'all',
    euro: EURO_CLASSES.find(e => e === euro) ?? 'all',
    band: BANDS.find(b => b === band) ?? 'all',
  };
}

function readPeriod(params: URLSearchParams): ReportPeriod {
  const start = parseDate(params.get('start'));
  const end = parseDate(params.get('end'));
  return start && end && start < end ? { start, end } : defaultReportPeriod();
}

/** Filters and period live in the URL so a view can be shared. */
export function usePortfolioState() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const key = params.toString();

  const filters = useMemo(() => readFilters(new URLSearchParams(key)), [key]);
  const period = useMemo(() => readPeriod(new URLSearchParams(key)), [key]);

  const write = useCallback((mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(key);
    mutate(next);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [key, pathname, router]);

  const setFilters = useCallback((patch: Partial<PortfolioFilters>) => {
    const merged = { ...filters, ...patch };
    write(p => {
      const set = (k: string, v: string, empty: string) => (v === empty ? p.delete(k) : p.set(k, v));
      set('q', merged.search, '');
      set('group', merged.group, 'all');
      set('contract', merged.contract, 'all');
      set('euro', merged.euro, 'all');
      set('band', merged.band, 'all');
    });
  }, [filters, write]);

  const clearFilters = useCallback(() => setFilters(EMPTY_FILTERS), [setFilters]);

  const setPeriod = useCallback((next: ReportPeriod) => {
    write(p => {
      p.set('start', next.start.toISOString().slice(0, 10));
      p.set('end', next.end.toISOString().slice(0, 10));
    });
  }, [write]);

  return { filters, setFilters, clearFilters, period, setPeriod };
}
