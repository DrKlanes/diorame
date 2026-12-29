// What an effect with options has besides its strength: two each. Every one is a row of steps, so all of them are set the same way. The
// values and their limits are today's (fx/DofControls.tsx, fx/LivingInkControls.tsx, fx/FXRow.tsx).
import type { Action } from '../../../../types/strataActions';
import type { AppState, PostProcessingSettings } from '../../../../types/strataTypes';
import { DOF_SWEEP_HOLD_MAX, DOF_SWEEP_HOLD_MIN } from '../../canvas/dofSweep';
import { INK_MARK_MAX, INK_MARK_MIN, INK_RATES } from '../../canvas/livingInkFrame';
import { formatZPlane } from '../../fx/fxSubControl';
import type { GlyphName } from '../glyphs';
import { clamp } from '../springs';
import type { Effect } from './effects';
import { styleOf, techniqueOf, TECHNIQUES } from './print';

/** `face`: its icon or, where a number says it better, `number`. `steps`, `at`: how many it has and where it is.
 *  `isAmount`: many steps in a row, that are dragged; a tap on the others goes to the next one. `isOpen`: a button for something else, and
 *  whether that is open. */
export type Option = {
	id: string; name: string; said: string; face?: GlyphName; number?: string;
	steps: number; at: number; isAmount?: true; go: (to: number) => void; isOpen?: boolean;
};
type Words = { t: (key: string, params?: Record<string, string | number>) => string; language: string };

const MODES = ['free', 'lock', 'sweep'] as const;
const FORMS = ['circle', 'square', 'stroke'] as const;
const SIZES = [{ id: 'fine', value: .4 }, { id: 'small', value: .65 }, { id: 'medium', value: 1 }, { id: 'large', value: 1.5 }] as const;
const DEPTHS = ['1bit', 'cga', '8color', 'retro', 'hiColor', 'pocket', 'stylized', 'original'] as const;

const nearest = (values: readonly number[], v: number) => values.reduce((best, x, i) => Math.abs(x - v) < Math.abs(values[best] - v) ? i : best, 0);

/** The options of an effect, as they are now; none for the ones that have only their strength. */
export function optionsOf(key: Effect['key'], state: Pick<AppState, 'postProcessing' | 'currentLayerIndex' | 'totalLayers'>, dispatch: (action: Action) => void, { t, language }: Words, print: { isOpen: boolean; toggle: () => void }): readonly Option[] {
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
			id: 'mode', name: t('fx.dof.mode'), said: t(`fx.dof.${MODES[mode]}`), face: `op_${MODES[mode]}`, steps: 3, at: mode,
			go: to => {
				if (to === 2) { set('focusSweep', 1); return; }
				if (mode === 2) set('focusSweep', 0);
				// From the sweep it keeps the layer it had; from free it takes the current one.
				if (to === 0) set('focusTargetLayer', -1);
				else if (now.focusTargetLayer === -1) set('focusTargetLayer', state.currentLayerIndex);
			},
		};
		if (mode === 0) return [how, { id: 'plane', name: t('fx.subcontrol.zPlane'), said: formatZPlane(now.focusDist), face: 'op_plane', isAmount: true, ...range('focusDist', -5000, 5000, 50) }];
		if (mode === 1) return [how, { id: 'layer', name: t('fx.subcontrol.layer'), said: String(now.focusTargetLayer + 1), number: String(now.focusTargetLayer + 1), ...range('focusTargetLayer', 0, state.totalLayers - 1, 1) }];
		const hold = now.focusSweepHold.toLocaleString(language);
		return [how, { id: 'hold', name: t('fx.subcontrol.sweepHold'), said: t('topbar.timelapse.seconds', { n: hold }), number: hold, isAmount: true, ...range('focusSweepHold', DOF_SWEEP_HOLD_MIN, DOF_SWEEP_HOLD_MAX, .5) }];
	}
	if (key === 'particles') {
		const form = Math.max(0, FORMS.indexOf(now.particleType)), size = nearest(SIZES.map(s => s.value), now.particleSize);
		return [
			{ id: 'form', name: t('fx.subcontrol.form'), said: t(`fx.particles.${FORMS[form]}`), face: `op_${FORMS[form]}`, steps: 3, at: form, go: to => dispatch({ type: 'SET_PARTICLE_TYPE', payload: FORMS[to] }) },
			{ id: 'size', name: t('fx.subcontrol.size'), said: t(`fx.particles.size.${SIZES[size].id}`), face: `op_size_${SIZES[size].id}`, steps: 4, at: size, go: to => set('particleSize', SIZES[to].value) },
		];
	}
	if (key === 'livingInk') {
		const mark = now.livingInkMark.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const at = INK_RATES.includes(now.livingInkRate) ? INK_RATES.indexOf(now.livingInkRate) : 1, rate = INK_RATES[at];
		return [
			{ id: 'mark', name: t('fx.subcontrol.markSize'), said: mark, face: 'op_mark', isAmount: true, ...range('livingInkMark', INK_MARK_MIN, INK_MARK_MAX, .05) },
			{ id: 'rhythm', name: t('fx.subcontrol.rhythm'), said: rate ? t('fx.livingInk.perSecond', { n: rate }) : t('fx.livingInk.continuous'), ...(rate ? { number: String(rate) } : { face: 'op_rhythm' as const }), steps: INK_RATES.length, at, go: to => set('livingInkRate', INK_RATES[to]) },
		];
	}
	if (key === 'pixelArt') {
		const depth = range('pixelArtDepth', 2, 16, 2), dither = now.pixelArtDither;
		return [
			{ id: 'depth', name: t('fx.subcontrol.depth'), said: t(`fx.depth.${DEPTHS[depth.at]}`), number: String(2 + depth.at * 2), ...depth },
			{ id: 'dither', name: t('fx.subcontrol.dither'), said: dither < .05 ? t('fx.dither.clean') : `${Math.round(dither * 100)}%`, face: 'op_dither', isAmount: true, ...range('pixelArtDither', 0, 1, .1) },
		];
	}
	if (key === 'superRiso') {
		const now = state.postProcessing.superRiso, technique = techniqueOf(now), { styles, styleName } = technique, style = styleOf(now);
		return [
			{ id: 'technique', name: t('fx.superRiso.technique'), said: t(`fx.superRiso.technique.${technique.id}`), face: technique.face, steps: TECHNIQUES.length, at: TECHNIQUES.indexOf(technique), go: to => dispatch({ type: 'SET_SUPER_RISO', payload: { technique: TECHNIQUES[to].id } }) },
			{ id: 'style', name: t('fx.superRiso.style'), said: style < 0 ? t('fx.superRiso.style.own') : t(`${styleName}${styles[style]}`), ...(style < 0 ? { face: 'op_own' as const } : { number: String(style + 1) }), steps: styles.length, at: style, go: to => dispatch({ type: 'APPLY_SUPER_RISO_STYLE', payload: styles[to] }) },
			{ id: 'settings', name: t('fx.superRiso.settings'), said: '', face: 'op_settings', steps: 1, at: 0, go: print.toggle, isOpen: print.isOpen },
		];
	}
	return [];
}
