// Shared display formatters (design system §0 / §14.5). Intl formatters are
// built once at module load, and every date formatter pins an explicit
// timeZone so server and browser render identical text.

// DB datetimes are SGT wall-clock values tagged as UTC, so render them in UTC.
// Month names are fixed (ICU en-GB now prints "Sept"); design system: "09 Oct 2026".
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

// Real timestamps (e.g. generatedAt) are shown in Singapore time.
const timestampParts = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Singapore',
});

const moneyFormatter = new Intl.NumberFormat('en-SG', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wholeMoneyFormatter = new Intl.NumberFormat('en-SG', { maximumFractionDigits: 0 });

const compactFormatter = new Intl.NumberFormat('en-SG', {
  notation: 'compact',
  maximumSignificantDigits: 3,
});

const integerFormatter = new Intl.NumberFormat('en-SG');

const MINUS = '−';

export const EM_DASH = '—';

export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return EM_DASH;
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return EM_DASH;
  return `${String(x.getUTCDate()).padStart(2, '0')} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
}

export function formatMonthYear(d: string | Date | null | undefined): string {
  if (!d) return EM_DASH;
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return EM_DASH;
  return `${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
}

/** `04 Dec 2026, 14:20` in Singapore time. */
export function formatTimestamp(d: string): string {
  const parts = Object.fromEntries(timestampParts.formatToParts(new Date(d)).map(p => [p.type, p.value]));
  const month = MONTHS[Number(parts.month) - 1] ?? '';
  return `${String(parts.day).padStart(2, '0')} ${month} ${parts.year}, ${parts.hour}:${parts.minute}`;
}

function signed(v: number, body: string): string {
  return v < 0 ? `${MINUS}${body}` : body;
}

/** `SGD 1,234.56`; negatives use a real minus sign. */
export function formatMoney(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH;
  return signed(v, `SGD ${moneyFormatter.format(Math.abs(v))}`);
}

/** `SGD 1,235` — whole dollars for dense tables. */
export function formatMoneyWhole(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH;
  return signed(v, `SGD ${wholeMoneyFormatter.format(Math.abs(v))}`);
}

/** `SGD 2.49M` / `SGD 45.2K`; plain below SGD 10K (§14.5). */
export function formatMoneyCompact(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH;
  const abs = Math.abs(v);
  const body = abs < 10_000 ? wholeMoneyFormatter.format(abs) : compactFormatter.format(abs);
  return signed(v, `SGD ${body}`);
}

/** Cost per km: always cents. */
export function formatCostPerKm(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH;
  return `SGD ${moneyFormatter.format(v)}`;
}

export function formatNumber(v: number): string {
  return integerFormatter.format(v);
}

/** One decimal for averages (e.g. 2.3 visits per vehicle). */
export function formatDecimal(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return EM_DASH;
  return v.toLocaleString('en-SG', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Uptime-style percentage with one decimal: `97.4%`. */
export function formatPct(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return EM_DASH;
  return `${v.toFixed(digits)}%`;
}

export function formatHours(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return EM_DASH;
  return `${v.toFixed(1)} h`;
}

export function formatKm(v: number | null | undefined): string {
  if (v === null || v === undefined) return EM_DASH;
  return `${integerFormatter.format(Math.round(v))} km`;
}

/** Fewer than two visits with a reading, or readings that imply an impossible distance. */
export const NO_MILEAGE = 'Not enough reliable mileage readings in period';

export function annualMileageLabel(km: number | null): string {
  return km === null ? NO_MILEAGE : `${formatKm(km)} per year (extrapolated)`;
}
