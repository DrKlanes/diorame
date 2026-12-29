// CINEMA's effects in the row at the bottom: which ones, and what the height of its column means. The
// pictogram of each one has its key. The values and their limits are today's (fx/FXPanel.tsx, fx/FXRow.tsx).
import type { Action } from '../../../../types/strataActions';
import type { PostProcessingEnabled, PostProcessingSettings } from '../../../../types/strataTypes';
import { INK_FORCE_MAX, INK_FORCE_MIN } from '../../canvas/livingInkFrame';
import type { GlyphName } from '../glyphs';
import { clamp } from '../springs';
import { techniqueOf } from './print';

/** `min`, `max`, `step`: of the value. `isSome`: its lowest is not nothing yet, so it has a place of its own over the foot; `stops`: the names
 *  of the only three it has, lowest first. `middle`: its nothing is in the middle, and not at the foot. `write`: how its value is read, when
 *  it is not out of 100. `stays`: pulled down to its nothing it is still on; only a tap turns it off. `hasOptions`: options.ts. */
export type Effect = {
	key: keyof PostProcessingEnabled & GlyphName; value: keyof PostProcessingSettings; name: string;
	min: number; max: number; step: number; isSome?: true; stops?: readonly string[]; middle?: true; stays?: true; write?: 'px' | 'tenths'; hasOptions?: true;
};

const amount = { min: 0, max: 1, step: .01 } as const, three = { min: 0, max: 1, step: .5, isSome: true } as const;

export const EFFECTS: readonly Effect[] = [
	{ key: 'grain', value: 'grain', name: 'fx.texture.grain.label', ...amount },
	{ key: 'grunge', value: 'grungeIntensity', name: 'fx.texture.grunge.label', ...three, stops: ['fx.intensity.subtle', 'fx.intensity.medium', 'fx.intensity.intense'] },
	{ key: 'riso', value: 'riso', name: 'fx.texture.riso.label', ...amount },
	{ key: 'vignette', value: 'vignette', name: 'fx.lens.vignette.label', ...amount },
	{ key: 'chromaticAberration', value: 'chromaticAberration', name: 'fx.lens.chromaticAb.tooltip', ...amount },
	{ key: 'distortion', value: 'distortion', name: 'fx.lens.distortion.label', min: -1, max: 1, step: .01, middle: true },
	{ key: 'glow', value: 'glow', name: 'fx.lens.glow.label', ...amount },
	{ key: 'dof', value: 'dof', name: 'fx.lens.dof.label', ...amount, hasOptions: true },
	{ key: 'fog', value: 'fog', name: 'fx.atmosphere.fog.label', ...amount },
	{ key: 'particles', value: 'particles', name: 'fx.atmosphere.particles.label', ...amount, hasOptions: true },
	{ key: 'wiggle', value: 'wiggle', name: 'fx.atmosphere.stopMotion.label', ...three, stops: ['fx.intensity.light', 'fx.intensity.medium', 'fx.intensity.heavy'] },
	{ key: 'livingInk', value: 'livingInk', name: 'fx.atmosphere.livingInk.label', min: INK_FORCE_MIN, max: INK_FORCE_MAX, step: .1, isSome: true, write: 'tenths', hasOptions: true },
	{ key: 'pixelArt', value: 'pixelArtSize', name: 'fx.atmosphere.pixelArt.label', min: 2, max: 12, step: 1, isSome: true, write: 'px', hasOptions: true },
	{ key: 'superRiso', value: 'superRiso', name: 'fx.superRiso.label', ...amount, stays: true, hasOptions: true },
];

/** How much there is of it. Of Super Riso, of what its technique calls its own (print.ts). */
export const strengthOf = (e: Effect, of: PostProcessingSettings): number => e.key === 'superRiso' ? techniqueOf(of.superRiso).at(of.superRiso) : of[e.value] as number;
export const setStrength = (e: Effect, of: PostProcessingSettings, value: number): Action => e.key === 'superRiso'
	? { type: 'SET_SUPER_RISO', payload: techniqueOf(of.superRiso).to(value) } : { type: 'SET_FX_INTENSITY', payload: { fx: e.value, value } };

/** How much of a drag stays on the nothing of the middle, on each side of it (of the whole column). */
const NOTCH = .05;
/** On a step, and without the tail of a sum in binary: .57 and not .5700000000000001. */
const tidy = (e: Effect, v: number) => Number((Math.round(v / e.step) * e.step).toFixed(2)) || 0;
const lastOf = (e: Effect) => Math.round((e.max - e.min) / e.step);
const nearest = (e: Effect, v: number) => clamp(Math.round((v - e.min) / e.step), 0, lastOf(e));

/** How high the column stands over its foot, 0 to 1. What is not nothing is already up. */
export function shareOf(e: Effect, v: number): number {
	return e.isSome ? (nearest(e, v) + 1) / (lastOf(e) + 1) : clamp((v - e.min) / (e.max - e.min), 0, 1);
}

/** The value of a column pulled to `to` (0 to 1, and beyond when the hand goes on): null is off, pulled all the way down. */
export function valueAt(e: Effect, to: number): number | null {
	if (e.isSome) { const i = Math.round(to * (lastOf(e) + 1)) - 1; return i < 0 ? null : tidy(e, e.min + Math.min(i, lastOf(e)) * e.step); }
	if (e.middle) { const x = (to - .5) * 2, over = Math.max(0, Math.abs(x) - 2 * NOTCH); return tidy(e, clamp(Math.sign(x) * over, e.min, e.max)); }
	const v = tidy(e, clamp(e.min + to * (e.max - e.min), e.min, e.max));
	return v <= e.min && !e.stays ? null : v;
}

/** Where a drag starts from: what `valueAt` gives back as this same value. One that is off (null) comes out from under the hand. */
export function dragFrom(e: Effect, v: number | null): number {
	if (v === null) return e.middle ? .5 : 0;
	return e.middle ? .5 + v / 2 + Math.sign(v) * NOTCH : shareOf(e, v);
}
