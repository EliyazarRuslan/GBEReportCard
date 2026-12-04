'use client';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}

/** Outlined toggle group (design system "Toggle group standard"). */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded-[var(--radius-control)] border border-rule bg-sheet">
      {options.map((opt, i) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`relative min-h-9 px-3 text-[13px] transition-colors duration-150 focus-visible:z-10 ${
              i > 0 ? 'border-l border-rule' : ''
            } ${active ? 'bg-brass-soft font-semibold text-ink' : 'text-ink-2 hover:bg-wash'}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
