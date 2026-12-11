import { describe, expect, it } from 'vitest';
import { formatGateApplies, formatGateOf, formatGateShift, frameOnStage, gateStageFit } from '../src/utils/formatGate';
import type { DrawFormat } from '../src/types/strataTypes';

const f45: DrawFormat = { type: '4:5', orientation: 'portrait', rect: { x: -400, y: -500, w: 800, h: 1000 } };
// Animation mode: the frame's plane has scale 1, so the numbers below are the rect's own.
const base = { mode: 'cinematic' as const, cinematicType: 'forward' as const, format: f45, drawingZoom: 1, drawingPan: { x: 0, y: 0 }, currentLayerIndex: 0, isAnimationMode: true };

describe('Formato in CINEMA 3D presets: the canvas gate is the frame where DRAW draws it (v3.29.17)', () => {
	it('places the gate on the frame: stage centre + rect · zoom + pan', () => {
		expect(formatGateOf(base, { w: 1366, h: 1024 })).toEqual({ x: 283, y: 12, w: 800, h: 1000 });
		const moved = { ...base, drawingZoom: 0.5, drawingPan: { x: 100, y: -50 } };
		expect(frameOnStage(moved)).toEqual({ x: -100, y: -300, w: 400, h: 500 });
		expect(formatGateOf(moved, { w: 1000, h: 800 })).toEqual({ x: 400, y: 100, w: 400, h: 500 });
	});

	it('shifts the scene by the stage centre minus the frame centre (registered to the full view)', () => {
		expect(formatGateShift(base)).toEqual({ x: -0, y: -0 });
		expect(formatGateShift({ ...base, drawingPan: { x: 120, y: -30 } })).toEqual({ x: -120, y: 30 });
		const off = { ...base, format: { ...f45, rect: { x: 0, y: 0, w: 400, h: 500 } } };
		expect(formatGateShift(off)).toEqual({ x: -200, y: -250 });
	});

	it('applies only in CINEMA, with a frame, outside the flat view', () => {
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'forward', format: f45 })).toBe(true);
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'flat', format: f45 })).toBe(false);
		expect(formatGateApplies({ mode: 'drawing', cinematicType: 'forward', format: f45 })).toBe(false);
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'orbit', format: null })).toBe(false);
		expect(formatGateOf({ ...base, format: null }, { w: 1000, h: 800 })).toBeNull();
		expect(formatGateShift({ ...base, cinematicType: 'flat' })).toBeNull();
		expect(formatGateShift({ ...base, mode: 'drawing' })).toBeNull();
		expect(formatGateOf(base, { w: 0, h: 0 })).toBeNull();
	});

	it('fits the DRAW view only when the frame is not whole on the stage (v3.29.19)', () => {
		const stage = { w: 1366, h: 1024 };
		expect(gateStageFit({ ...base, drawingZoom: 0.8 }, stage)).toBeNull();
		const zoomed = gateStageFit({ ...base, drawingZoom: 3 }, stage);
		expect(zoomed).not.toBeNull();
		const after = formatGateOf({ ...base, drawingZoom: zoomed!.zoom, drawingPan: zoomed!.pan }, stage)!;
		expect(after.x).toBeGreaterThanOrEqual(0);
		expect(after.y).toBeGreaterThanOrEqual(0);
		expect(after.x + after.w).toBeLessThanOrEqual(stage.w);
		expect(after.y + after.h).toBeLessThanOrEqual(stage.h);
		expect(gateStageFit({ ...base, drawingZoom: 0.5, drawingPan: { x: 2000, y: 0 } }, stage)).not.toBeNull();
		expect(gateStageFit({ ...base, cinematicType: 'flat', drawingZoom: 3 }, stage)).toBeNull();
	});
});
