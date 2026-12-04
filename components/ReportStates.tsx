import { DownloadIcon, Skeleton } from './ui/primitives';

export function ReportLoading({ label }: { label: string }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-10 w-80" />
      <div className="sheet space-y-4 p-6">
        <Skeleton className="h-5 w-56" />
        <div className="grid grid-cols-2 gap-6 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}
        </div>
      </div>
      <p className="text-center text-[13px] text-ink-3" role="status">{label}</p>
    </div>
  );
}

export function ReportError({ message }: { message: string }) {
  return (
    <div className="sheet px-6 py-10 text-center" role="alert">
      <p className="text-sm font-medium text-ink">The report could not be loaded</p>
      <p className="mt-1 text-sm text-ink-3">{message}</p>
    </div>
  );
}

export function PdfDownloadLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] bg-brass px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brass-hover"
    >
      <DownloadIcon />
      {label}
    </a>
  );
}
