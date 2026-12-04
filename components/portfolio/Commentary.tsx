import type { CommentLine, Tone } from '../../lib/portfolio/commentary';

const MARK: Record<Tone, { glyph: string; className: string; sr: string }> = {
  bad: { glyph: '▲', className: 'text-bad', sr: 'Needs attention:' },
  neutral: { glyph: '●', className: 'text-ink-4', sr: 'Note:' },
  good: { glyph: '✓', className: 'text-good', sr: 'Positive:' },
};

export function CommentList({ lines, dense = false }: { lines: readonly CommentLine[]; dense?: boolean }) {
  if (lines.length === 0) return <p className="text-sm text-ink-3">Nothing to report for this selection.</p>;
  return (
    <ul className={dense ? 'space-y-1.5' : 'space-y-3'}>
      {lines.map(line => {
        const mark = MARK[line.tone];
        return (
          <li key={line.text} className="flex gap-2.5 text-[13px] leading-5 text-ink-2">
            <span className={`mt-px w-3 shrink-0 text-center text-[10px] leading-5 ${mark.className}`} aria-hidden>{mark.glyph}</span>
            <span><span className="sr-only">{mark.sr} </span>{line.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** "What the numbers say": findings generated from the selection, no hand-written prose. */
export function Commentary({ lines }: { lines: readonly CommentLine[] }) {
  return (
    <aside aria-labelledby="commentary-heading" className="border-t border-rule-soft bg-sheet-muted px-5 py-5 sm:px-6 lg:border-l lg:border-t-0">
      <h2 id="commentary-heading" className="figure text-[17px] font-semibold text-ink">What the numbers say</h2>
      <p className="mt-1 text-xs text-ink-3">Generated from the current selection</p>
      <div className="mt-4">
        <CommentList lines={lines} />
      </div>
    </aside>
  );
}
