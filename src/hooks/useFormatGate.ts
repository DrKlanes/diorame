import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type RefObject } from 'react';
import { formatGateApplies, formatGateOf, gateStageFit } from '../utils/formatGate';
import type { Action } from '../types/strataActions';

type Size = { w: number; h: number };

/**
 * Formato in CINEMA's 3D presets (v3.29.10; the frame where DRAW draws it since v3.29.17): the style that places the canvas container on the format gate, or
 * undefined (the container keeps `inset-0`, exactly as before). The stage is the container's parent, measured here:
 * the canvas itself cannot be the reference, it is what the gate resizes (ControlsV2's viewportSize follows it).
 * v3.29.19: each time the gate starts to apply (entering a 3D preset, a frame added or loaded) with the frame not whole on
 * the stage — DRAW zoomed in on a detail, or panned away — the DRAW view is fitted to it first (`gateStageFit`).
 */
export function useFormatGate(containerRef: RefObject<HTMLDivElement>, state: Parameters<typeof formatGateOf>[0], dispatch: Dispatch<Action>): CSSProperties | undefined {
	const [stage, setStage] = useState<Size | null>(null);
	const applies = formatGateApplies(state);
	const wasApplying = useRef(false);

	useEffect(() => {
		const parent = containerRef.current?.parentElement;
		if (!parent) return;
		const report = () => setStage(s => (s && s.w === parent.clientWidth && s.h === parent.clientHeight ? s : { w: parent.clientWidth, h: parent.clientHeight }));
		report();
		const observer = new ResizeObserver(report);
		observer.observe(parent);
		return () => observer.disconnect();
	}, [containerRef]);

	useEffect(() => {
		if (!stage) return;
		if (applies && !wasApplying.current) {
			const fit = gateStageFit(state, stage);
			if (fit) dispatch({ type: 'SET_DRAWING_ZOOM', payload: fit });
		}
		wasApplying.current = applies;
	}, [applies, stage]); // eslint-disable-line react-hooks/exhaustive-deps

	const gate = stage ? formatGateOf(state, stage) : null;
	return gate ? { inset: 'auto', left: gate.x, top: gate.y, width: gate.w, height: gate.h } : undefined;
}
