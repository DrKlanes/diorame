import { describe, expect, it } from 'vitest';
import { flatExportState, flatGateCamera, formatGateApplies, formatGateShift, frameOnStage, stageFitView } from '../src/utils/formatGate';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import type { AppState, DrawFormat } from '../src/types/strataTypes';

// v3.29.22 (Moisés: in Plana the frame must stay put, as in the presets): Plana keeps DRAW's view and gets its own camera.
const f45: DrawFormat = { type: '4:5', orientation: 'portrait', rect: { x: -200, y: -300, w: 400, h: 500 } };
const draw = { zoom: 0.8, pan: { x: 120, y: -40 } };
const flat = { mode: 'cinematic' as const, cinematicType: 'flat' as const, format: f45, drawingZoom: draw.zoom, drawingPan: draw.pan, currentLayerIndex: 0, isAnimationMode: true };

describe('Plana with a frame: a fixed frame and its own camera (v3.29.22)', () => {
	it('the gate applies only once Plana holds DRAW\'s view, and Plana never gets the 3D shift', () => {
		expect(formatGateApplies(flat)).toBe(false);
		const held = { ...flat, flatFrameView: draw };
		expect(formatGateApplies(held)).toBe(true);
		expect(formatGateShift(held)).toBeNull();
	});

	it('the frame sits where DRAW\'s view puts it, whatever the camera does', () => {
		const a = frameOnStage({ ...flat, flatFrameView: draw });
		const b = frameOnStage({ ...flat, flatFrameView: draw, drawingZoom: 3, drawingPan: { x: -500, y: 900 } });
		expect(b).toEqual(a);
	});

	it('the starting camera shows in the frame exactly the frame of the drawing', () => {
		const cam = flatGateCamera(flat, draw);
		const s = flatExportState({ ...flat, flatFrameView: draw, drawingZoom: cam.zoom, drawingPan: cam.pan });
		expect(s.flatFrameView).toBeNull();
		for (const k of ['x', 'y', 'w', 'h'] as const) expect(s.format!.rect[k]).toBeCloseTo(f45.rect[k], 9);
	});

	it('zooming the camera in frames a smaller part of the drawing, around the same centre', () => {
		const cam = flatGateCamera(flat, draw);
		const s = flatExportState({ ...flat, flatFrameView: draw, drawingZoom: cam.zoom * 2, drawingPan: { x: cam.pan.x * 2, y: cam.pan.y * 2 } });
		expect(s.format!.rect.w).toBeCloseTo(200, 9);
		expect(s.format!.rect.x + s.format!.rect.w / 2).toBeCloseTo(0, 9);
		expect(s.format!.rect.y + s.format!.rect.h / 2).toBeCloseTo(-50, 9);
	});

	it('other states pass through untouched', () => {
		const s3d = { ...flat, cinematicType: 'forward' as const, flatFrameView: draw };
		expect(flatExportState(s3d)).toBe(s3d);
		expect(flatExportState(flat)).toBe(flat);
	});

	it('a frame not whole on the stage is fitted first', () => {
		expect(stageFitView(flat, draw, { w: 1366, h: 1024 })).toBe(draw);
		const big = { zoom: 5, pan: { x: 0, y: 0 } };
		const v = stageFitView(flat, big, { w: 1366, h: 1024 });
		expect(v).not.toBe(big);
		expect(v.zoom).toBeLessThan(5);
	});

	it('leaving Plana gives DRAW its view back; «Centrar vista» puts the camera back on the frame', () => {
		const base: AppState = { ...initialState, format: f45, mode: 'cinematic', cinematicType: 'flat', currentLayerIndex: 0, isAnimationMode: true };
		const cam = flatGateCamera(base, draw);
		let s = appReducer(base, { type: 'SET_FLAT_FRAME_VIEW', payload: { view: draw, zoom: cam.zoom, pan: cam.pan } });
		s = appReducer(s, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 4, pan: { x: 1, y: 2 } } });
		const reset = appReducer(s, { type: 'RESET_DRAWING_VIEW' });
		expect(reset.drawingZoom).toBe(cam.zoom);
		expect(reset.drawingPan).toEqual(cam.pan);
		const toDraw = appReducer(s, { type: 'SET_MODE', payload: 'drawing' });
		expect(toDraw.flatFrameView).toBeNull();
		expect(toDraw.drawingZoom).toBe(draw.zoom);
		expect(toDraw.drawingPan).toEqual(draw.pan);
		const to3D = appReducer(s, { type: 'SET_CINEMATIC_TYPE', payload: 'forward' });
		expect(to3D.flatFrameView).toBeNull();
		expect(to3D.drawingZoom).toBe(draw.zoom);
		// The camera is kept for the way back, and LOAD-free entry consumes it.
		expect(toDraw.flatCamera).toEqual({ zoom: 4, pan: { x: 1, y: 2 }, gateZoom: draw.zoom });
		const back = appReducer({ ...toDraw, mode: 'cinematic' }, { type: 'SET_FLAT_FRAME_VIEW', payload: { view: draw, zoom: 4, pan: { x: 1, y: 2 } } });
		expect(back.flatCamera).toBeNull();
	});
});
