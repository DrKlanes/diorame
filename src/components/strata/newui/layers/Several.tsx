// Several layers chosen at once in the larger view, to take them nearer or further together: Shift and a click, or «Varias» where there is a screen to
// touch. Which ones they are is not the drawing's: it is not saved, and the one that is painted on is still the same. They are let go by pressing
// anywhere else and with Escape. The numbers, in group.ts; the drag and where the bracket stands, in makeLayers.ts.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from '../../../../i18n';
import type { HistorySnapshot } from '../../../../types/strataTypes';
import { MAX_LAYER_POSITION } from '../../../../utils/layerDepth';
import type { End } from './makeLayers';

const NONE: readonly number[] = [];
const ENDS: readonly End[] = ['front', 'back'];

export type Several = ReturnType<typeof useSeveral>;

export function useSeveral(root: RefObject<HTMLElement>, wide: boolean, { totalLayers, history, historyIndex, mode }: { totalLayers: number; history: readonly HistorySnapshot[]; historyIndex: number; mode: string }) {
	const [chosen, setChosen] = useState(NONE), [isOn, setOn] = useState(false);
	const clear = () => { setChosen(NONE); setOn(false); };
	const isThere = isOn || chosen.length > 0;

	useEffect(() => {
		if (!isThere) return;
		// As the options of a layer (useLayerTab.ts): it only hears, and a stroke is not made to wait. Undo is not anywhere else: what it takes back is theirs.
		const press = (e: PointerEvent) => { const at = e.target as Element; if (!root.current?.contains(at) && !at.closest?.('[data-key=undo], [data-key=redo]')) window.setTimeout(clear); };
		const key = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); clear(); };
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
		set: setChosen,
		toggle: (layer: number) => setChosen(was => (was.includes(layer) ? was.filter(l => l !== layer) : [...was, layer].sort((a, b) => a - b))),
		turn: () => { if (isOn) clear(); else setOn(true); },
		/** All of them, if this one is of a group. */
		groupOf: (layer: number) => (chosen.length > 1 && chosen.includes(layer) ? chosen : undefined),
	};
}

/** The bracket at their side: each end can be pulled, and the other one stays. */
export function Clasp({ chosen, positions, onStep, onEnd }: { chosen: readonly number[]; positions: readonly number[]; onStep: (end: End, by: number) => void; onEnd: () => void }) {
	const { t, language } = useTranslation();
	return (
		<div className="nu-clasp">
			{ENDS.map(end => {
				const p = positions[chosen[end === 'front' ? chosen.length - 1 : 0]];
				return <span key={end} data-end={end} role="slider" tabIndex={0} aria-label={t(`espacio.end.${end}`)} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={MAX_LAYER_POSITION} aria-valuenow={p}
					aria-valuetext={t('espacio.layer.position', { p: p.toLocaleString(language, { maximumFractionDigits: 2 }) })}
					onKeyDown={e => {
						const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
						if (!by) return;
						e.preventDefault();
						e.stopPropagation();
						onStep(end, by);
					}} onKeyUp={onEnd} onBlur={onEnd}><i /></span>;
			})}
		</div>
	);
}
