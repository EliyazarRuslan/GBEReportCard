import type { ReactNode } from 'react';
import { CONTRACT_LABEL, CONTRACT_NAME, isContractCode } from '../../lib/portfolio/groups';

interface SectionHeadingProps {
  id?: string;
  index?: string;
  title: string;
  meta?: ReactNode;
  aside?: ReactNode;
}

/** Section title row: numbered like the Excel sheet, meta on the right. */
export function SectionHeading({ id, index, title, meta, aside }: SectionHeadingProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 id={id} className="flex items-baseline gap-3 text-ink">
          {index && <span className="figure text-[15px] font-medium text-brass-text">{index}</span>}
          <span className="figure text-[22px] font-semibold leading-7">{title}</span>
        </h2>
        {meta && <div className="mt-1 text-[13px] text-ink-3">{meta}</div>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </div>
  );
}

type ChipTone = 'neutral' | 'warn' | 'alert' | 'good' | 'bad';

const CHIP_TONES: Record<ChipTone, string> = {
  neutral: 'bg-wash text-ink-2 ring-rule',
  warn: 'bg-warn-bg text-warn ring-warn-ring',
  alert: 'bg-alert-bg text-alert ring-alert-ring',
  good: 'bg-good-bg text-good ring-good-ring',
  bad: 'bg-bad-bg text-bad ring-bad-ring',
};

/** Short caveat or state chip; the full sentence goes in `title` (§14.11). */
export function Chip({ tone = 'neutral', title, children }: { tone?: ChipTone; title?: string; children: ReactNode }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${CHIP_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const CONTRACT_DOT: Record<string, string> = { CM: 'bg-mcp', CT: 'bg-cmp', PP: 'bg-pmp' };

/** Contract type: identity dot + label, never colour alone. */
export function ContractBadge({ code }: { code: string }) {
  if (!code) return <span className="text-ink-4">—</span>;
  const known = isContractCode(code);
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink" title={known ? CONTRACT_NAME[code] : code}>
      <span className={`size-2 rounded-full ${CONTRACT_DOT[code] ?? 'bg-ink-4'}`} aria-hidden />
      {known ? CONTRACT_LABEL[code] : code}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded bg-rule-soft ${className}`} />;
}

export function Dash() {
  return <span className="text-ink-4">—</span>;
}

interface ButtonProps {
  onClick?: () => void;
  href?: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  title?: string;
  disabled?: boolean;
}

const BUTTON_BASE =
  'inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] px-3.5 text-[13px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50';
const BUTTON_VARIANT = {
  primary: 'bg-brass font-semibold text-white hover:bg-brass-hover',
  secondary: 'border border-rule bg-sheet font-medium text-ink-2 hover:border-brass hover:text-ink',
};

export function Button({ onClick, href, children, variant = 'secondary', title, disabled }: ButtonProps) {
  const cls = `${BUTTON_BASE} ${BUTTON_VARIANT[variant]}`;
  if (href) {
    return <a href={href} className={cls} title={title}>{children}</a>;
  }
  return (
    <button type="button" onClick={onClick} className={cls} title={title} disabled={disabled}>
      {children}
    </button>
  );
}

export function DownloadIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
    </svg>
  );
}
