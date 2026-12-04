export const PAGE_SIZES = [25, 50, 100] as const;

export interface PageSlice<T> {
  rows: T[];
  /** Zero-based page actually shown, clamped into range. */
  page: number;
  pages: number;
  /** One-based index of the first row shown (0 when empty). */
  from: number;
  /** One-based index of the last row shown. */
  to: number;
  total: number;
}

/** Slice one page out of `rows`; out-of-range pages clamp to the nearest valid page. */
export function paginate<T>(rows: readonly T[], page: number, size: number): PageSlice<T> {
  const safeSize = Math.max(1, Math.floor(size));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / safeSize));
  const current = Math.min(Math.max(0, Math.floor(page)), pages - 1);
  const start = current * safeSize;
  const slice = rows.slice(start, start + safeSize);
  return { rows: slice, page: current, pages, from: total === 0 ? 0 : start + 1, to: start + slice.length, total };
}
