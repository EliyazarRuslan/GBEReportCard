'use client';

import { useMemo } from 'react';
import useSWR from 'swr';
import { fetchJson } from '../../lib/fetch-json';
import { buildBenchmark, summarize } from '../../lib/portfolio/benchmark';
import { portfolioCommentary } from '../../lib/portfolio/commentary';
import { applyFilters, isFiltered, type PortfolioFilters } from '../../lib/portfolio/filter';
import { scoreFleet } from '../../lib/portfolio/indicators';
import type { PortfolioReport } from '../../lib/portfolio/types';
import { periodQuery } from '../../lib/report-period';
import { BenchmarkSection } from './BenchmarkSection';
import { HealthReference } from './HealthReference';
import { GroupLens } from './GroupLens';
import { HeadlineStrip, HeadlineStripSkeleton } from './HeadlineStrip';
import { Masthead } from './Masthead';
import { usePortfolioState } from './usePortfolioState';
import { VehicleSection } from './VehicleSection';

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="sheet flex flex-col items-center gap-3 px-6 py-12 text-center" role="alert">
      <p className="text-sm font-medium text-ink">The portfolio could not be loaded</p>
      <p className="text-sm text-ink-3">{message}</p>
      <button type="button" onClick={onRetry} className="min-h-9 rounded-[var(--radius-control)] bg-brass px-4 text-[13px] font-semibold text-white hover:bg-brass-hover">
        Try again
      </button>
    </div>
  );
}

function useBenchmarks(data: PortfolioReport | undefined, filters: PortfolioFilters) {
  const all = useMemo(() => data?.vehicles ?? [], [data]);
  const scores = useMemo(() => scoreFleet(all), [all]);
  const filtered = useMemo(() => applyFilters(all, filters, scores), [all, filters, scores]);
  const benchmark = useMemo(() => buildBenchmark(filtered), [filtered]);
  const portfolio = useMemo(() => summarize(all), [all]);
  const lensBenchmark = useMemo(
    () => buildBenchmark(applyFilters(all, { ...filters, group: 'all' }, scores)),
    [all, filters, scores],
  );
  const commentary = useMemo(() => portfolioCommentary(filtered, scores, benchmark), [filtered, scores, benchmark]);
  return { all, scores, filtered, benchmark, portfolio, lensBenchmark, commentary };
}

/** Customer Report Card: portfolio KPIs, vehicle indicators and benchmark. */
export function PortfolioDashboard() {
  const { filters, setFilters, clearFilters, period, setPeriod } = usePortfolioState();
  const { data, error, isLoading, mutate } = useSWR<PortfolioReport>(
    `/api/portfolio?${periodQuery(period)}`,
    fetchJson,
    { revalidateOnFocus: false, keepPreviousData: true },
  );

  const { all, scores, filtered, benchmark, portfolio, lensBenchmark, commentary } = useBenchmarks(data, filters);
  const filteredView = isFiltered(filters);

  return (
    <div className="space-y-6">
      <Masthead report={data} period={period} onPeriodChange={setPeriod} refreshing={isLoading && Boolean(data)} />

      {error && !data ? (
        <LoadError message={error instanceof Error ? error.message : 'Request failed'} onRetry={() => mutate()} />
      ) : !data ? (
        <HeadlineStripSkeleton />
      ) : (
        <>
          <HeadlineStrip stats={benchmark.portfolio} baseline={filteredView ? portfolio : null} report={data} contractMix={filtered} />
          <HealthReference />
          <GroupLens
            groups={lensBenchmark.groups}
            selected={filters.group}
            onSelect={group => setFilters({ group })}
            commentary={commentary}
          />
          <VehicleSection
            rows={filtered}
            total={all.length}
            scores={scores}
            filters={filters}
            onFiltersChange={setFilters}
            onClear={clearFilters}
            report={data}
          />
          <BenchmarkSection benchmark={benchmark} portfolio={portfolio} filtered={filteredView} report={data} />
        </>
      )}
    </div>
  );
}
