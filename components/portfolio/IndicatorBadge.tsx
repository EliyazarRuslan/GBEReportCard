import type { VehicleScore } from '../../lib/portfolio/indicators';
import { BAND_META } from './bandMeta';

/** Score 0–100 with its band; the marker shows where it sits on the scale. */
export function IndicatorBadge({ score }: { score: VehicleScore | undefined }) {
  if (!score) return <span className="text-ink-4">—</span>;
  const meta = BAND_META[score.band];
  return (
    <span
      className="inline-flex items-center gap-2.5"
      title={`${meta.label}: ${score.score} of 100, ranked against ${score.peer.count} ${score.peer.label} vehicles`}
    >
      <span className="relative h-[3px] w-12 rounded-full bg-rule-soft" aria-hidden>
        <span className={`absolute -top-[3px] size-[9px] -translate-x-1/2 rounded-full ring-2 ring-sheet ${meta.track}`}
          style={{ left: `${score.score}%` }} />
      </span>
      <span className="num w-7 text-right text-[13px] font-semibold text-ink">{Math.round(score.score)}</span>
      <span className={`text-xs font-medium ${meta.text}`}>{meta.label}</span>
    </span>
  );
}
