export type Status = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const statusStyles: Record<Status, string> = {
  success: 'bg-good-bg text-good ring-good-ring',
  warning: 'bg-warn-bg text-warn ring-warn-ring',
  danger: 'bg-alert-bg text-alert ring-alert-ring',
  info: 'bg-info-bg text-info ring-info-ring',
  neutral: 'bg-wash text-ink-2 ring-rule',
};

const dotStyles: Record<Status, string> = {
  success: 'bg-good',
  warning: 'bg-warn',
  danger: 'bg-alert',
  info: 'bg-info',
  neutral: 'bg-ink-4',
};

export function StatusBadge({ status, label }: { status: Status; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyles[status]}`}>
      <span className={`size-1.5 rounded-full ${dotStyles[status]}`} aria-hidden />
      {label}
    </span>
  );
}
