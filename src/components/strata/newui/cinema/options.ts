// What an effect with options has besides its strength: two each. Every one is a row of steps, so all of them are set the same way. The
// values and their limits are today's (fx/DofControls.tsx, fx/LivingInkControls.tsx, fx/FXRow.tsx).
import type { Action } from '../../../../types/strataActions';
import type { AppState, PostProcessingSettings } from '../../../../types/strataTypes';
import { DOF_SWEEP_HOLD_MAX, DOF_SWEEP_HOLD_MIN } from '../../canvas/dofSweep';
import { INK_MARK_MAX, INK_MARK_MIN, INK_RATES } from '../../canvas/livingInkFrame';
import { formatZPlane } from '../../fx/fxSubControl';
import { clamp } from '../springs';
import type { Effect } from './effects';

/** `face`: its icon (a line and its dots) or, where a number says it better, `number`. `steps`, `at`: how many it has and where it is.
 *  `isAmount`: many steps in a row, that are dragged; a tap on the others goes to the next one. */
export type Option = {
	id: string; name: string; said: string; face?: string; number?: string;
	steps: number; at: number; isAmount?: true; go: (to: number) => void;
};
type Words = { t: (key: string, params?: Record<string, string | number>) => string; language: string };

const circle = (r: number) => `M${12 + r} 12A${r} ${r} 0 1 1 ${12 - r} 12A${r} ${r} 0 1 1 ${12 + r} 12Z`;
const MODES = [
	{ id: 'free', face: 'M12 3.5V7.5M12 16.5V20.5M3.5 12H7.5M16.5 12H20.5•12 12 2.6' },
	{ id: 'lock', face: 'M12 11V20.8•12 7.5 4.3' },
	{ id: 'sweep', face: 'M5 12H19M9.3 6L12 3.3L14.7 6M9.3 18L12 20.7L14.7 18•12 12' },
] as const;
const FORMS = [{ id: 'circle', face: circle(6.5) }, { id: 'square', face: 'M6 6H18V18H6Z' }, { id: 'stroke', face: 'M5 17.5C10 16 15 11.5 19 6.5' }] as const;
const SIZES = [{ id: 'fine', value: .4 }, { id: 'small', value: .65 }, { id: 'medium', value: 1 }, { id: 'large', value: 1.5 }] as const;
const DEPTHS = ['1bit', 'cga', '8color', 'retro', 'hiColor', 'pocket', 'stylized', 'original'] as const;

const nearest = (values: readonly number[], v: number) => values.reduce((best, x, i) => Math.abs(x - v) < Math.abs(values[best] - v) ? i : best, 0);

/** The options of an effect, as they are now; none for the ones that have only their strength. */
export function optionsOf(key: Effect['key'], state: Pick<AppState, 'postProcessing' | 'currentLayerIndex' | 'totalLayers'>, dispatch: (action: Action) => void, { t, language }: Words): readonly Option[] {
	const now = state.postProcessing;
	const set = (fx: keyof PostProcessingSettings, value: number) => dispatch({ type: 'SET_FX_INTENSITY', payload: { fx, value } });
	/** Every value from `min` to `max`, `step` by `step`. */
	const range = (fx: keyof PostProcessingSettings, min: number, max: number, step: number) => ({
		steps: Math.round((max - min) / step) + 1, at: clamp(Math.round(((now[fx] as number) - min) / step), 0, Math.round((max - min) / step)),
		go: (to: number) => set(fx, Number((min + to * step).toFixed(2))),
	});

	if (key === 'dof') {
		const mode = now.focusSweep === 1 ? 2 : now.focusTargetLayer === -1 ? 0 : 1;
		const how: Option = {
			id: 'mode', name: t('fx.dof.mode'), said: t(`fx.dof.${MODES[mode].id}`), face: MODES[mode].face, steps: 3, at: mode,
			go: to => {
				if (to === 2) { set('focusSweep', 1); return; }
				if (mode === 2) set('focusSweep', 0);
				// From the sweep it keeps the layer it had; from free it takes the current one.
				if (to === 0) set('focusTargetLayer', -1);
				else if (now.focusTargetLayer === -1) set('focusTargetLayer', state.currentLayerIndex);
			},
		};
		if (mode === 0) return [how, { id: 'plane', name: t('fx.subcontrol.zPlane'), said: formatZPlane(now.focusDist), face: 'M5 7.5V16.5M19 7.5V16.5M12 3.5V20.5•12 12 2.6', isAmount: true, ...range('focusDist', -5000, 5000, 50) }];
		if (mode === 1) return [how, { id: 'layer', name: t('fx.subcontrol.layer'), said: String(now.focusTargetLayer + 1), number: String(now.focusTargetLayer + 1), ...range('focusTargetLayer', 0, state.totalLayers - 1, 1) }];
		const hold = now.focusSweepHold.toLocaleString(language);
		return [how, { id: 'hold', name: t('fx.subcontrol.sweepHold'), said: t('topbar.timelapse.seconds', { n: hold }), number: hold, isAmount: true, ...range('focusSweepHold', DOF_SWEEP_HOLD_MIN, DOF_SWEEP_HOLD_MAX, .5) }];
	}
	if (key === 'particles') {
		const form = Math.max(0, FORMS.findIndex(f => f.id === now.particleType)), size = nearest(SIZES.map(s => s.value), now.particleSize);
		return [
			{ id: 'form', name: t('fx.subcontrol.form'), said: t(`fx.particles.${FORMS[form].id}`), face: FORMS[form].face, steps: 3, at: form, go: to => dispatch({ type: 'SET_PARTICLE_TYPE', payload: FORMS[to].id }) },
			{ id: 'size', name: t('fx.subcontrol.size'), said: t(`fx.particles.size.${SIZES[size].id}`), face: `•12 12 ${[2, 3.4, 5, 7][size]}`, steps: 4, at: size, go: to => set('particleSize', SIZES[to].value) },
		];
	}
	if (key === 'livingInk') {
		const mark = now.livingInkMark.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const at = INK_RATES.includes(now.livingInkRate) ? INK_RATES.indexOf(now.livingInkRate) : 1, rate = INK_RATES[at];
		return [
			{ id: 'mark', name: t('fx.subcontrol.markSize'), said: mark, face: '•9 14 5.2•17.8 6.6 2', isAmount: true, ...range('livingInkMark', INK_MARK_MIN, INK_MARK_MAX, .05) },
			{ id: 'rhythm', name: t('fx.subcontrol.rhythm'), said: rate ? t('fx.livingInk.perSecond', { n: rate }) : t('fx.livingInk.continuous'), ...(rate ? { number: String(rate) } : { face: 'M3 12C5 6.5 8 6.5 10 10.5S15 17.5 17 13.5S19.5 10 21 10' }), steps: INK_RATES.length, at, go: to => set('livingInkRate', INK_RATES[to]) },
		];
	}
	if (key === 'pixelArt') {
		const depth = range('pixelArtDepth', 2, 16, 2), dither = now.pixelArtDither;
		return [
			{ id: 'depth', name: t('fx.subcontrol.depth'), said: t(`fx.depth.${DEPTHS[depth.at]}`), number: String(2 + depth.at * 2), ...depth },
			{ id: 'dither', name: t('fx.subcontrol.dither'), said: dither < .05 ? t('fx.dither.clean') : `${Math.round(dither * 100)}%`, face: '•6.5 6.5 1.9•17.5 6.5 1.9•12 12 1.9•6.5 17.5 1.9•17.5 17.5 1.9', isAmount: true, ...range('pixelArtDither', 0, 1, .1) },
		];
	}
	return [];
}
