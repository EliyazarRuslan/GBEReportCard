import { formatNumber } from '../../lib/format';
import { PAGE_SIZES, type PageSlice } from '../../lib/paging';

interface PagerProps {
  slice: Pick<PageSlice<unknown>, 'page' | 'pages' | 'from' | 'to' | 'total'>;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  /** What the rows are, for the range text and screen readers, e.g. "customers". */
  noun: string;
}

const navButton = 'min-h-8 border border-rule px-3 text-ink-2 transition-colors duration-150 hover:bg-wash disabled:cursor-not-allowed disabled:opacity-40';

/** Range text, rows-per-page and previous/next, in one quiet footer row. */
export function Pager({ slice, pageSize, onPage, onPageSize, noun }: PagerProps) {
  const { page, pages, from, to, total } = slice;
  return (
    <nav aria-label={`${noun} pages`} className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-rule px-5 py-3 text-[13px] text-ink-3 sm:px-6">
      <span className="num" aria-live="polite">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)} {noun}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          Rows
          <select value={pageSize} onChange={e => onPageSize(Number(e.target.value))}
            className="min-h-8 rounded-[var(--radius-control)] border border-rule bg-sheet px-2 text-[13px] text-ink">
            {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <span className="num">Page {formatNumber(page + 1)} of {formatNumber(pages)}</span>
        <div className="flex">
          <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)}
            className={`${navButton} rounded-l-[var(--radius-control)]`}>Previous</button>
          <button type="button" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}
            className={`${navButton} rounded-r-[var(--radius-control)] border-l-0`}>Next</button>
        </div>
      </div>
    </nav>
  );
}
