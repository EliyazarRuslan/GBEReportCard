import type { ReactNode } from 'react';

type Variant = 'default' | 'success' | 'warning' | 'danger';

const MARKER: Record<Exclude<Variant, 'default'>, { dot: string; label: string }> = {
  success: { dot: 'bg-good', label: 'Within target' },
  warning: { dot: 'bg-warn', label: 'Watch' },
  danger: { dot: 'bg-alert', label: 'Action needed' },
};

/**
 * A flat figure inside a MetricGrid: no box of its own (sections are the
 * only boxes). Status shows as a labelled dot, never colour alone.
 */
export function MetricCard({
  label,
  value,
  subtitle,
  variant = 'default',
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  variant?: Variant;
}) {
  const marker = variant === 'default' ? null : MARKER[variant];
  return (
    <div className="min-w-0 border-l border-rule-soft py-1 pl-4">
      <p className="caption flex items-center gap-1.5">
        {marker && <span className={`size-1.5 rounded-full ${marker.dot}`} title={marker.label} aria-hidden />}
        {label}
        {marker && <span className="sr-only"> ({marker.label})</span>}
      </p>
      <p className="figure mt-1.5 whitespace-nowrap text-[26px] font-semibold leading-8 text-ink">{value}</p>
      {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
    </div>
  );
}

const COLS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 md:grid-cols-3',
  4: 'grid-cols-2 md:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6',
};

/** Figures separated by hairlines; the wrapper clips the first column's rule. */
export function MetricGrid({ cols, children }: { cols: 2 | 3 | 4 | 5 | 6; children: ReactNode }) {
  return (
    <div className="overflow-hidden">
      <div className={`-ml-px grid gap-y-5 ${COLS[cols]}`}>{children}</div>
    </div>
  );
}
