import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { formatGateOf } from '../utils/formatGate';
import type { AppState } from '../types/strataTypes';

type Size = { w: number; h: number };

/**
 * Formato in CINEMA's 3D presets (v3.29.10; the frame where DRAW draws it since v3.29.17): the style that places the canvas container on the format gate, or
 * undefined (the container keeps `inset-0`, exactly as before). The stage is the container's parent, measured here:
 * the canvas itself cannot be the reference, it is what the gate resizes (ControlsV2's viewportSize follows it).
 */
export function useFormatGate(containerRef: RefObject<HTMLDivElement>, state: Parameters<typeof formatGateOf>[0]): CSSProperties | undefined {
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
	return gate ? { inset: 'auto', left: gate.x, top: gate.y, width: gate.w, height: gate.h } : undefined;
}
