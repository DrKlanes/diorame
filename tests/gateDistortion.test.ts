import { describe, expect, it } from 'vitest';
import { createTransformPoint, type FrameProjectionParams } from '../src/components/strata/canvas/transformPoint';
import { unprojectCinematicPoint } from '../src/components/strata/canvas/unprojectPoint';
import { formatDistortOrigin, formatGateShift } from '../src/utils/formatGate';
import type { DrawFormat } from '../src/types/strataTypes';

// v3.29.20: with the 3D Formato gate, CINEMA's lens distortion is centred on the frame, not on the camera axis.
const f45: DrawFormat = { type: '4:5', orientation: 'portrait', rect: { x: 100, y: -500, w: 800, h: 1000 } };
const state = { mode: 'cinematic' as const, cinematicType: 'forward' as const, format: f45, drawingZoom: 1, drawingPan: { x: 0, y: 0 }, currentLayerIndex: 0, isAnimationMode: true };
const shift = formatGateShift(state)!;
const layer = { z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 };
const frame = (distortOrigin: FrameProjectionParams['distortOrigin'], k = -0.4): FrameProjectionParams => ({
	isCinematic: true, camera: { x: 0, y: 0, z: 0 }, viewZoom: 1, viewPan: shift, centerXScreen: 400, centerYScreen: 500,
	distortCenterX: 400, distortCenterY: 500, camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false,
	arcPivotScale: 0, distortionK: k, cinematicType: 'forward', shake: { x: 0, y: 0 }, distortOrigin,
});

describe('Lens distortion centred on the 3D Formato frame (v3.29.20)', () => {
	it('the frame centre stays put and the warp is symmetric about it', () => {
		const o = formatDistortOrigin(state, 1)!;
		expect(o).toEqual({ x: 500, y: 0 });
		const p = createTransformPoint(layer, frame(o));
		const c = p(o.x, o.y);
		expect(c.x).toBeCloseTo(400, 9);
		expect(c.y).toBeCloseTo(500, 9);
		const l = p(o.x - 300, o.y), r = p(o.x + 300, o.y);
		expect(400 - l.x).toBeCloseTo(r.x - 400, 9);
		expect(r.x - 400).not.toBeCloseTo(300, 3);
	});

	it('without an origin the arithmetic is the one of always (camera axis)', () => {
		const a = createTransformPoint(layer, frame(null));
		const b = createTransformPoint(layer, frame(undefined));
		expect(a(123, -45)).toEqual(b(123, -45));
		expect(formatDistortOrigin({ ...state, format: null }, 1)).toBeNull();
	});

	it('the un-projection inverts it', () => {
		const o = formatDistortOrigin(state, 1)!;
		const fwd = createTransformPoint(layer, frame(o))(700, 200);
		const back = unprojectCinematicPoint({
			screenX: fwd.x, screenY: fwd.y, centerXScreen: 400, centerYScreen: 500, camera: { x: 0, y: 0, z: 0, rotation: 0 },
			focalLength: 800, viewZoomOffset: 0, layerSpacingFactor: 1, referenceZ: 0, viewZoom: 1, viewPan: shift,
			distortionK: -0.4, distortCenterX: 400, distortCenterY: 500, distortOrigin: o,
		})!;
		expect(back.x).toBeCloseTo(700, 4);
		expect(back.y).toBeCloseTo(200, 4);
	});
});
