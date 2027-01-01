// Several layers chosen at once in the larger view, to take them nearer or further together: Shift and a click, or «Varias» where there is a screen to
// touch. Which ones they are is not the drawing's: it is not saved, and the one that is painted on is still the same. They are let go by pressing
// anywhere else and with Escape. The numbers, in group.ts; the drag and where the bracket stands, in makeLayers.ts.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useTranslation } from '../../../../i18n';
import type { HistorySnapshot } from '../../../../types/strataTypes';
import { MAX_LAYER_POSITION } from '../../../../utils/layerDepth';
import { GRIP_DOTS } from './geometry';
import type { End } from './makeLayers';

const NONE: readonly number[] = [];

export type Several = ReturnType<typeof useSeveral>;

export function useSeveral(root: RefObject<HTMLElement>, wide: boolean, { totalLayers, currentLayerIndex, history, historyIndex, mode }: { totalLayers: number; currentLayerIndex: number; history: readonly HistorySnapshot[]; historyIndex: number; mode: string }) {
	const [chosen, setChosen] = useState(NONE), [isOn, setOn] = useState(false);
	/** With «Varias» on, the last one was taken off by hand: nobody else comes back by itself. */
	const isEmptied = useRef(false);
	const set = (layers: readonly number[]) => { isEmptied.current = false; setChosen(layers); };
	const clear = () => { set(NONE); setOn(false); };
	const isThere = isOn || chosen.length > 0;

	useEffect(() => {
		if (!isThere) return;
		// As the options of a layer (useLayerTab.ts): it only hears, and a stroke is not made to wait. Undo is not anywhere else: what it takes back is theirs.
		const press = (e: PointerEvent) => { const at = e.target as Element; if (!root.current?.contains(at) && !at.closest?.('[data-key=undo], [data-key=redo]')) window.setTimeout(clear); };
		const key = (e: WindowEventMap['keydown']) => { if (e.key !== 'Escape') return; e.stopPropagation(); clear(); };
		window.addEventListener('pointerdown', press, { capture: true, passive: true });
		window.addEventListener('keydown', key, { capture: true });
		return () => {
			window.removeEventListener('pointerdown', press, { capture: true });
			window.removeEventListener('keydown', key, { capture: true });
		};
	}, [isThere, root]);

	// Undoing what was done with them changes the order back: they are again the ones they were at that step.
	const steps = useRef(new WeakMap<HistorySnapshot, readonly number[]>());
	// A layer more or less, or nowhere to see them: they are other layers.
	useLayoutEffect(() => () => { clear(); steps.current = new WeakMap(); }, [totalLayers, wide, mode]);
	const last = useRef({ history, step: history[historyIndex] }), step = history[historyIndex];
	useLayoutEffect(() => {
		const isBack = step !== last.current.step && history === last.current.history, then = isBack ? steps.current.get(step) ?? NONE : chosen;
		last.current = { history, step };
		steps.current.set(step, then);
		if (then !== chosen) setChosen(then);
	}, [chosen, history, step]);

	return {
		chosen, isOn, clear,
		/** Other than those, and still choosing. */
		set,
		/** The first one comes with the layer that is painted on, that is chosen already: taken off, as any other, by choosing it again. */
		toggle: (layer: number) => {
			const starts = !chosen.length && !(isOn && isEmptied.current), next = starts ? [...new Set([currentLayerIndex, layer])] : chosen.includes(layer) ? chosen.filter(l => l !== layer) : [...chosen, layer];
			set(next.sort((a, b) => a - b));
			isEmptied.current = !next.length;
		},
		turn: () => { if (isOn) { clear(); return; } setOn(true); if (!chosen.length) set([currentLayerIndex]); },
		/** All of them, if this one is of a group. */
		groupOf: (layer: number) => (chosen.length > 1 && chosen.includes(layer) ? chosen : undefined),
	};
}

/** The bracket at their side: each end can be pulled, and the other one stays; by the handle in the middle they go all together (its outline, in makeLayers.ts). */
export function Clasp({ chosen, positions, onStep, onKey, onEnd }: { chosen: readonly number[]; positions: readonly number[]; onStep: (end: End, by: number) => void; /** On the handle. */ onKey: (e: KeyboardEvent) => void; onEnd: () => void }) {
	const { t, language } = useTranslation();
	const slider = (p: number) => ({ role: 'slider', tabIndex: 0, 'aria-orientation': 'vertical', 'aria-valuemin': 0, 'aria-valuemax': MAX_LAYER_POSITION, 'aria-valuenow': p,
		'aria-valuetext': t('espacio.layer.position', { p: p.toLocaleString(language, { maximumFractionDigits: 2 }) }), onKeyUp: onEnd, onBlur: onEnd }) as const;
	const [back, front] = [positions[chosen[0]], positions[chosen[chosen.length - 1]]];
	const dot = (end: End) => (
		<span data-end={end} {...slider(end === 'front' ? front : back)} aria-label={t(`espacio.end.${end}`)}
			onKeyDown={e => {
				const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
				if (!by) return;
				e.preventDefault();
				e.stopPropagation();
				onStep(end, by);
			}}><i /></span>
	);
	return (
		<div className="nu-clasp">
			{dot('front')}
			<span className="nu-grip" {...slider((back + front) / 2)} aria-label={t('espacio.grip', { n: chosen.length })} onKeyDown={onKey}>
				<svg aria-hidden><path /><path />{GRIP_DOTS.map((row, i) => <g key={i}>{row.map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.65} />)}</g>)}</svg>
			</span>
			{dot('back')}
		</div>
	);
}
