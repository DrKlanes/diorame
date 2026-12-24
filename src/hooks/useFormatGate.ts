import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type RefObject } from 'react';
import { flatGateCamera, formatGateApplies, formatGateOf, frameOnStage, frameViewOf, gateOnNewStage, gateStageFit, scaleView, stageFitView } from '../utils/formatGate';
import { isFlatView } from '../utils/flatView';
import type { Action } from '../types/strataActions';
import type { AppState } from '../types/strataTypes';

type Size = { w: number; h: number };

/**
 * Formato in CINEMA's 3D presets (the frame where DRAW draws it): the style that places the canvas
 * container on the format gate, or undefined (the container keeps `inset-0`). The stage is the
 * container's parent, measured here: the canvas itself cannot be the reference, it is what the gate resizes (ControlsV2's
 * viewportSize follows it).
 * Each time the gate starts to apply in a 3D preset with the frame not whole on the stage — DRAW zoomed in on a
 * detail, or panned away — it is placed with a fitted view (`gateStageFit` → `gateView`), and CINEMA's own stays as
 * it was. When the stage changes size with the gate on it, the frame is placed again (`gateOnNewStage`).
 * Plana: entering it with a frame keeps the view of CINEMA (the frame fitted the same way) and starts Plana's own camera on the
 * same picture; the frame then stays put while the camera moves. If the frame itself moves or changes size there, the
 * camera follows so the drawing stays where it is on screen. Without a frame, that view comes back. Plana's camera is
 * remembered for the session: going to DRAW and back finds the same framing.
 */
export function useFormatGate(containerRef: RefObject<HTMLDivElement>, state: Parameters<typeof formatGateOf>[0] & { flatCamera: AppState['flatCamera'] }, dispatch: Dispatch<Action>): CSSProperties | undefined {
	const [stage, setStage] = useState<Size | null>(null);
	const applies = formatGateApplies(state);
	const wasApplying = useRef(false);
	const lastStage = useRef<Size | null>(null);
	const flat = isFlatView(state);
	const lastCentre = useRef<{ x: number; y: number } | null>(null);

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
		if (applies && !wasApplying.current && !flat) {
			const fit = gateStageFit(state, stage);
			if (fit) dispatch({ type: 'SET_GATE_VIEW', payload: fit });
		} else if (applies && lastStage.current !== stage) {
			const placed = gateOnNewStage(state, stage);
			if (placed) dispatch({ type: 'SET_GATE_VIEW', payload: placed.gateView });
			if (placed?.camera) {
				const f = frameOnStage({ ...state, gateView: placed.gateView })!;
				lastCentre.current = { x: f.x + f.w / 2, y: f.y + f.h / 2 };
				dispatch({ type: 'SET_DRAWING_ZOOM', payload: placed.camera });
			}
		}
		wasApplying.current = applies;
		lastStage.current = stage;
	}, [applies, stage]); // eslint-disable-line react-hooks/exhaustive-deps

	// The frame went: so does the place it had.
	const orphan = !state.format && !!state.gateView;
	useEffect(() => { if (orphan) dispatch({ type: 'SET_GATE_VIEW', payload: null }); }, [orphan, dispatch]);

	// Plana: take DRAW's view on entering with a frame; give it back when the frame goes.
	const view = state.flatFrameView;
	useEffect(() => {
		if (!stage || !flat) return;
		if (state.format && !view) {
			const placed = frameViewOf(state);
			const v = stageFitView(state, placed, stage);
			const kept = state.flatCamera;
			const cam = kept ? scaleView(kept, v.zoom / kept.gateZoom) : flatGateCamera(state, v);
			lastCentre.current = null;
			if (v !== placed) dispatch({ type: 'SET_GATE_VIEW', payload: v });
			dispatch({ type: 'SET_FLAT_FRAME_VIEW', payload: { view: { zoom: state.drawingZoom || 1, pan: state.drawingPan || { x: 0, y: 0 } }, zoom: cam.zoom, pan: cam.pan } });
		} else if (!state.format && view) {
			dispatch({ type: 'SET_FLAT_FRAME_VIEW', payload: { view: null, zoom: view.zoom, pan: view.pan } });
		}
	}, [flat, !!state.format, !!view, stage]); // eslint-disable-line react-hooks/exhaustive-deps

	// Plana: the frame moved or resized (handles, «Ajustar a la vista», another proportion) — the camera follows its centre.
	const f = flat && view ? frameOnStage(state) : null;
	const cx = f ? f.x + f.w / 2 : NaN, cy = f ? f.y + f.h / 2 : NaN;
	useEffect(() => {
		if (!f) { lastCentre.current = null; return; }
		const last = lastCentre.current;
		lastCentre.current = { x: cx, y: cy };
		if (!last || (last.x === cx && last.y === cy)) return;
		const pan = state.drawingPan || { x: 0, y: 0 };
		dispatch({ type: 'SET_DRAWING_ZOOM', payload: { zoom: state.drawingZoom || 1, pan: { x: pan.x - (cx - last.x), y: pan.y - (cy - last.y) } } });
	}, [cx, cy]); // eslint-disable-line react-hooks/exhaustive-deps

	const gate = stage ? formatGateOf(state, stage) : null;
	return gate ? { inset: 'auto', left: gate.x, top: gate.y, width: gate.w, height: gate.h } : undefined;
}
