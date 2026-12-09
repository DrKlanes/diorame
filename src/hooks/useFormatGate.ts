import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { formatGateOf } from '../utils/formatGate';
import type { AppState } from '../types/strataTypes';
import { T } from '../design-system/tokens';

type Size = { w: number; h: number };

/**
 * Formato in CINEMA's 3D presets (v3.29.10): the style that sizes the canvas container to the format gate, or
 * undefined (the container keeps `inset-0`, exactly as before). The stage is the container's parent, measured here:
 * the canvas itself cannot be the reference, it is what the gate resizes (ControlsV2's viewportSize follows it).
 */
export function useFormatGate(containerRef: RefObject<HTMLDivElement>, state: Pick<AppState, 'mode' | 'cinematicType' | 'format' | 'isDarkMode'>): CSSProperties | undefined {
	const edge = state.isDarkMode ? T.gateEdgeDark : T.gateEdge;
	const [stage, setStage] = useState<Size | null>(null);

	useEffect(() => {
		const parent = containerRef.current?.parentElement;
		if (!parent) return;
		const report = () => setStage(s => (s && s.w === parent.clientWidth && s.h === parent.clientHeight ? s : { w: parent.clientWidth, h: parent.clientHeight }));
		report();
		const observer = new ResizeObserver(report);
		observer.observe(parent);
		return () => observer.disconnect();
	}, [containerRef]);

	const gate = stage ? formatGateOf(state, stage) : null;
	return gate ? { inset: 'auto', left: gate.x, top: gate.y, width: gate.w, height: gate.h, boxShadow: `0 0 0 1px ${edge}` } : undefined;
}
