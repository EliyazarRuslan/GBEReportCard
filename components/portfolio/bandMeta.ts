import type { Band } from '../../lib/portfolio/indicators';

export interface BandMeta {
  label: string;
  dot: string;
  text: string;
  track: string;
}

/** Display tokens per performance band: teal leading, neutral on par, orange lagging. */
export const BAND_META: Record<Band, BandMeta> = {
  leading: { label: 'Leading', dot: 'bg-good', text: 'text-good', track: 'bg-good' },
  'on-par': { label: 'On par', dot: 'bg-ink-4', text: 'text-ink-2', track: 'bg-ink-3' },
  lagging: { label: 'Lagging', dot: 'bg-bad', text: 'text-bad', track: 'bg-bad' },
};
