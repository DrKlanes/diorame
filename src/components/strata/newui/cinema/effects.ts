// CINEMA's effects in the row at the bottom: which ones, how each is drawn (a line and its dots, as in glyphs.tsx), and what the height
// of its column means. The values and their limits are today's (fx/FXPanel.tsx, fx/FXRow.tsx).
import type { PostProcessingEnabled, PostProcessingSettings } from '../../../../types/strataTypes';
import { clamp } from '../springs';

/** `min`, `max`, `step`: of the value. `stops`: the only three it has, lowest first. `middle`: its nothing is in the middle, and not at the foot. */
export type Effect = {
	key: keyof PostProcessingEnabled; value: keyof PostProcessingSettings; name: string; line: string;
	min: number; max: number; step: number; stops?: readonly string[]; middle?: true;
};

const amount = { min: 0, max: 1, step: .01 } as const, three = { min: 0, max: 1, step: .5 } as const;

export const EFFECTS: readonly Effect[] = [
	{ key: 'grain', value: 'grain', name: 'fx.texture.grain.label', ...amount, line: '•5.5 6.5 1.5•11.5 5 1.15•17.8 6.8 1.6•8.3 11.8 1.9•14.7 12 1.35•20 12.7 1.05•4.7 16.8 1.2•11.5 18.3 1.7•17.7 18 1.3' },
	{ key: 'grunge', value: 'grungeIntensity', name: 'fx.texture.grunge.label', ...three, stops: ['fx.intensity.subtle', 'fx.intensity.medium', 'fx.intensity.intense'], line: 'M6 3.5H18A2.5 2.5 0 0 1 20.5 6V18A2.5 2.5 0 0 1 18 20.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5ZM13.5 3.7L9.5 10L13.7 13.5L11 20.3•16.7 8.5 1.5' },
	{ key: 'riso', value: 'riso', name: 'fx.texture.riso.label', ...amount, line: '•4.6 12 1.3•10.6 12 2.4•18.3 12 3.9' },
	{ key: 'vignette', value: 'vignette', name: 'fx.lens.vignette.label', ...amount, line: 'M9.5 3.5H14.5A6 6 0 0 1 20.5 9.5V14.5A6 6 0 0 1 14.5 20.5H9.5A6 6 0 0 1 3.5 14.5V9.5A6 6 0 0 1 9.5 3.5Z•12 12 3' },
	{ key: 'chromaticAberration', value: 'chromaticAberration', name: 'fx.lens.chromaticAb.tooltip', ...amount, line: 'M15.7 12A6.2 6.2 0 1 1 3.3 12A6.2 6.2 0 1 1 15.7 12ZM20.7 12A6.2 6.2 0 1 1 8.3 12A6.2 6.2 0 1 1 20.7 12Z•12 12 1.6' },
	{ key: 'distortion', value: 'distortion', name: 'fx.lens.distortion.label', min: -1, max: 1, step: .01, middle: true, line: 'M4.8 4.8C9 3 15 3 19.2 4.8C21 9 21 15 19.2 19.2C15 21 9 21 4.8 19.2C3 15 3 9 4.8 4.8Z•12 12 2.6' },
	{ key: 'glow', value: 'glow', name: 'fx.lens.glow.label', ...amount, line: 'M12 2.8V5M12 19V21.2M2.8 12H5M19 12H21.2M5.5 5.5L7 7M17 17L18.5 18.5M18.5 5.5L17 7M7 17L5.5 18.5•12 12 3.7' },
	{ key: 'fog', value: 'fog', name: 'fx.atmosphere.fog.label', ...amount, line: 'M3.5 7.5H14.5M7.5 12H20.5M3.5 16.5H13•19.2 7.5 1.5•17.7 16.5 1.5' },
	{ key: 'wiggle', value: 'wiggle', name: 'fx.atmosphere.stopMotion.label', ...three, stops: ['fx.intensity.light', 'fx.intensity.medium', 'fx.intensity.heavy'], line: 'M8.5 5.5H15.5A1.5 1.5 0 0 1 17 7V17A1.5 1.5 0 0 1 15.5 18.5H8.5A1.5 1.5 0 0 1 7 17V7A1.5 1.5 0 0 1 8.5 5.5ZM3.5 8.5V15.5M20.5 8.5V15.5•12 12' },
];

/** How much of a drag stays on the nothing of the middle, on each side of it (of the whole column). */
const NOTCH = .05;
/** On a step, and without the tail of a sum in binary: .57 and not .5700000000000001. */
const tidy = (e: Effect, v: number) => Number((Math.round(v / e.step) * e.step).toFixed(2)) || 0;
const nearest = (e: Effect, v: number) => clamp(Math.round((v - e.min) / e.step), 0, Math.round((e.max - e.min) / e.step));

/** How high the column stands over its foot, 0 to 1. The lowest stop is not nothing, so it is already up. */
export function shareOf(e: Effect, v: number): number {
	return e.stops ? (nearest(e, v) + 1) / e.stops.length : clamp((v - e.min) / (e.max - e.min), 0, 1);
}

/** The value of a column pulled to `to` (0 to 1, and beyond when the hand goes on): null is off, pulled all the way down. */
export function valueAt(e: Effect, to: number): number | null {
	if (e.stops) { const i = Math.round(to * e.stops.length) - 1; return i < 0 ? null : e.min + Math.min(i, e.stops.length - 1) * e.step; }
	if (e.middle) { const x = (to - .5) * 2, over = Math.max(0, Math.abs(x) - 2 * NOTCH); return tidy(e, clamp(Math.sign(x) * over, e.min, e.max)); }
	const v = tidy(e, clamp(e.min + to * (e.max - e.min), e.min, e.max));
	return v <= e.min ? null : v;
}

/** Where a drag starts from: what `valueAt` gives back as this same value. One that is off (null) comes out from under the hand. */
export function dragFrom(e: Effect, v: number | null): number {
	if (v === null) return e.middle ? .5 : 0;
	return e.middle ? .5 + v / 2 + Math.sign(v) * NOTCH : shareOf(e, v);
}
