import type { ReactNode } from 'react';

/** One sheet per report section: heading row, then content. No nested cards. */
export function ReportSection({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: ReactNode;
}) {
  const [index, ...rest] = title.split(' — ');
  const heading = rest.length > 0 ? rest.join(' — ') : title;
  const eyebrow = rest.length > 0 ? index : null;
  return (
    <section className="sheet overflow-hidden">
      <div className="flex items-baseline justify-between gap-4 border-b border-rule-soft px-5 py-4 sm:px-6">
        <h3 className="flex items-baseline gap-3">
          {eyebrow && <span className="figure text-[14px] font-medium text-brass-text">{eyebrow.replace('Section ', '')}</span>}
          <span className="figure text-[19px] font-semibold text-ink">{heading}</span>
        </h3>
        {badge && <span className="caption">{badge}</span>}
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}
