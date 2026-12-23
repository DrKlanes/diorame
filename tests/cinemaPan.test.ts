// Dragging the framing of a CINEMA preset (canvas/cinemaPan.ts): the maths against the render's own projection, with
// the camera the real tick gives in every preset that takes the drag. The gesture, event by event, is
// cinemaGesture.test.ts; real touches on the built app are e2e/cinema.spec.ts.
import { describe, it, expect } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { CINEMATIC_DEPTH_MULTIPLIER } from '../src/components/strata/canvas/cinematicCamera';
import { framingOf, grabDepth, grabbedLayerZ, inkBox, limitFraming, panStep, restFramingZ } from '../src/components/strata/canvas/cinemaPan';
import { buildDiorFields } from '../src/utils/diorPayload';
import { depthPositions, depthSpan, depthZ } from '../src/utils/layerDepth';
import { restCameraZ } from '../src/utils/parallaxFrame';
import type { AppState, Shape } from '../src/types/strataTypes';
import { PRESETS, SIZE, advance, cinema, depthOfLayer, opticsOf, project, startLive, type Live } from './helpers/cinemaLive';

const zOf = (layer: number) => layer * -BASE_DEPTH_STEP;
/** A filled square, `half` to each side of (cx, cy), on a layer. */
const square = (layer: number, cx = 0, cy = 0, half = 400, extra: Partial<Shape> = {}): Shape => ({
	id: `sq-${layer}-${cx}-${cy}`, color: '#222222', zIndex: zOf(layer),
	points: [{ x: cx - half, y: cy - half }, { x: cx + half, y: cy - half }, { x: cx + half, y: cy + half }, { x: cx - half, y: cy + half }],
	isEraser: false, isDrawInside: false, isDrawBehind: false, ...extra,
});
const centreZ = (s: AppState) => {
	const positions = depthPositions(s);
	return s.pointOfInterest ? depthZ(positions, s.pointOfInterest.z) * CINEMATIC_DEPTH_MULTIPLIER : ((depthSpan(positions, s.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER;
};
const withFraming = (s: AppState, by: { x: number; y: number }): AppState => {
	const f = framingOf(s);
	return { ...s, pointOfInterest: { x: f.x + by.x, y: f.y + by.y, z: f.z } };
};
/** The world point of a plane the render paints at a screen point: found with the render's own projection, forwards. */
const under = (live: Live, layerZ: number, at: { x: number; y: number }) => {
	const scale = opticsOf(live).focalLength / depthOfLayer(live, layerZ), r = live.camera.rotation || 0;
	const w = { x: live.camera.x, y: live.camera.y };
	for (let i = 0; i < 60; i++) {
		const p = project(live, layerZ, w);
		const ex = (at.x - p.x) / scale, ey = (at.y - p.y) / scale;
		w.x += ex * Math.cos(r) + ey * Math.sin(r);
		w.y += -ex * Math.sin(r) + ey * Math.cos(r);
	}
	return w;
};
// A finger that wanders: right, down, back and across, a few pixels a frame.
const fingerStep = (i: number) => ({ x: 9 * Math.cos(i * 0.21) + 4, y: 7 * Math.sin(i * 0.13) - 2 });

describe('the point a first drag makes', () => {
	it('stands at the depth the presets already centre on, so none of them jumps when it appears', () => {
		const scenes: AppState[] = [
			cinema(), cinema({ totalLayers: 1 }), cinema({ totalLayers: 4 }), cinema({ totalLayers: 10 }),
			cinema({ totalLayers: 4, layerPositions: [0, 0.4, 5, 9] }), cinema({ totalLayers: 3, layerPositions: [2, 2.1, 2.2] }),
			cinema({ totalLayers: 6, layerPositions: [0, 1, 2, 3, 4, 8.5], isAnimationMode: true }),
		];
		for (const s of scenes) {
			const made = { ...s, pointOfInterest: framingOf(s) };
			expect(made.pointOfInterest).toMatchObject({ x: 0, y: 0 });
			expect(centreZ(made)).toBeCloseTo(centreZ(s), 9);
			// The diorama and the video rest their camera on the same depth.
			expect(restCameraZ(made.totalLayers, made.pointOfInterest.z, depthPositions(made))).toBeCloseTo(restCameraZ(s.totalLayers, null, depthPositions(s)), 9);
		}
		expect(restFramingZ(cinema({ totalLayers: 5 }))).toBe(-300);
	});

	it('and the camera of every preset is the same with it as without', () => {
		for (const cinematicType of PRESETS) {
			let bare = startLive(cinema({ cinematicType })), made = startLive(cinema({ cinematicType, pointOfInterest: framingOf(cinema({ cinematicType })) }));
			for (let i = 0; i < 90; i++) { bare = advance(bare); made = advance(made); }
			expect(made.camera.x).toBeCloseTo(bare.camera.x, 9);
			expect(made.camera.y).toBeCloseTo(bare.camera.y, 9);
			expect(made.camera.z).toBeCloseTo(bare.camera.z, 9);
		}
	});

	it('an existing point keeps its depth', () => {
		expect(framingOf(cinema({ pointOfInterest: { x: 30, y: -12, z: -600 } }))).toEqual({ x: 30, y: -12, z: -600 });
	});
});

describe('what was under the finger follows it, in every preset', () => {
	// Two worlds from the same frame: one takes the step, the other does not. What the preset does by itself is in both.
	const follow = (start: AppState, grabbedLayer: number | null, frames = 150) => {
		let live: Live = startLive(start, 0.7);
		const finger = { x: SIZE.w / 2 + 130, y: SIZE.h / 2 - 60 };
		const grabbedZ = grabbedLayer === null ? null : grabbedLayerZ(live.state, opticsOf(live), SIZE, finger);
		if (grabbedLayer !== null) expect(grabbedZ).toBe(zOf(grabbedLayer));
		let checked = 0;
		for (let i = 0; i < frames; i++) {
			const optics = opticsOf(live), d = fingerStep(i);
			const to = { x: finger.x + d.x, y: finger.y + d.y };
			const depth = grabDepth(live.state, optics, grabbedZ, live.state.viewZoomOffset);
			const step = panStep(live.state, optics, SIZE, grabbedZ, finger, to, live.state.viewZoomOffset, live.state.viewZoomOffset)!;
			expect(Number.isFinite(step.x) && Number.isFinite(step.y)).toBe(true);
			// Never more than the finger's travel is worth on the plane held: no runaway when the camera goes through a layer.
			expect(Math.hypot(step.x, step.y)).toBeLessThanOrEqual(Math.hypot(d.x, d.y) * depth / optics.focalLength * 1.6 + 1e-6);

			// The frame on screen, with the framing that step further on: the render paints the point held under the finger.
			const heldZ = grabbedZ !== null && depthOfLayer(live, grabbedZ) >= 250 ? grabbedZ : framingOf(live.state).z;
			if (depthOfLayer(live, heldZ) >= 250) {
				const held = under(live, heldZ, finger);
				const after = project(live, heldZ, held, step);
				expect(after.x).toBeCloseTo(to.x, 4);
				expect(after.y).toBeCloseTo(to.y, 4);
				checked++;
			}

			// And the preset takes the step whole on its next frame: its camera is that much further on, with its own
			// movement untouched.
			const taken = advance({ ...live, state: withFraming(live.state, step) }), left = advance(live);
			expect(taken.camera.x - left.camera.x).toBeCloseTo(step.x, 7);
			expect(taken.camera.y - left.camera.y).toBeCloseTo(step.y, 7);
			expect(taken.camera.z).toBeCloseTo(left.camera.z, 9);
			expect(taken.camera.rotation).toBeCloseTo(left.camera.rotation, 12);
			expect(taken.time).toBe(left.time);
			live = taken;
			finger.x = to.x; finger.y = to.y;
		}
		return { checked, live };
	};

	for (const cinematicType of PRESETS) {
		it(`${cinematicType}: with nothing under the finger, the plane the preset looks at`, () => {
			const { checked } = follow(cinema({ cinematicType }), null);
			expect(checked).toBeGreaterThan(20);
		});
		it(`${cinematicType}: a layer under the finger, with the hand-held camera on`, () => {
			const start = cinema({ cinematicType, isHandheldEnabled: true, handheldIntensity: 'high', shapes: [square(1, 0, 0, 3000), square(3, 0, 0, 3000)] });
			const { checked } = follow(start, 3);
			expect(checked).toBeGreaterThan(20);
		});
	}

	it('with a point of interest off centre, layers moved in depth and another spacing', () => {
		const start = cinema({
			cinematicType: 'crane', totalLayers: 4, layerPositions: [0, 0.5, 6, 9], layerSpacingFactor: 1.6,
			pointOfInterest: { x: 220, y: -140, z: -150 }, shapes: [square(2, 200, -100, 3000)],
		});
		expect(follow(start, 2).checked).toBeGreaterThan(100);
	});

	it('through a lens that bends the picture', () => {
		const base = cinema({ cinematicType: 'truck', shapes: [square(2, 0, 0, 3000)] });
		const start = { ...base, fxMasterEnabled: true, postProcessingEnabled: { ...base.postProcessingEnabled, distortion: true }, postProcessing: { ...base.postProcessing, distortion: 0.3 } };
		expect(follow(start, 2).checked).toBeGreaterThan(100);
	});

	it('with the camera rolled, dragging right moves the picture right', () => {
		let live = startLive(cinema({ cinematicType: 'twist' }));
		while (Math.abs(live.camera.rotation) < 0.3 || depthOfLayer(live, zOf(2)) < 800) live = advance(live);
		const offset = live.state.viewZoomOffset;
		const step = panStep(live.state, opticsOf(live), SIZE, null, { x: 500, y: 400 }, { x: 560, y: 400 }, offset, offset)!;
		// The world step is not along x: the camera is rolled.
		expect(Math.abs(step.y)).toBeGreaterThan(Math.abs(step.x) * 0.2);
		const before = project(live, zOf(2), { x: 0, y: 0 }), after = project(live, zOf(2), { x: 0, y: 0 }, step);
		expect(after.x - before.x).toBeCloseTo(60, 5);
		expect(after.y - before.y).toBeCloseTo(0, 5);
	});

	it('a pinch keeps what was under the fingers under them while the camera comes closer', () => {
		const live = startLive(cinema({ cinematicType: 'arc' }), 1.3);
		const optics = opticsOf(live), z = framingOf(live.state).z;
		// The fingers are on this point of the plane, well off the middle of the screen.
		const world = { x: 300, y: -200 };
		const at = project(live, z, world);
		const closer = live.state.viewZoomOffset + 900;
		const step = panStep(live.state, optics, SIZE, null, at, at, live.state.viewZoomOffset, closer)!;
		const near: Live = { ...live, state: { ...live.state, viewZoomOffset: closer } };
		// Left alone, the zoom would take the point away from the fingers...
		const drifted = project(near, z, world);
		expect(Math.hypot(drifted.x - at.x, drifted.y - at.y)).toBeGreaterThan(20);
		// ...and with the step it stays under them.
		const kept = project(near, z, world, step);
		expect(kept.x).toBeCloseTo(at.x, 5);
		expect(kept.y).toBeCloseTo(at.y, 5);
	});
});

describe('the plane a drag holds', () => {
	it('is the nearest layer with ink under the finger, never one pinned in 3D', () => {
		const s = cinema({ shapes: [square(1, 0, 0, 3000), square(3, 0, 0, 3000)] });
		const live = startLive(s);
		const finger = { x: 700, y: 380 };
		expect(grabbedLayerZ(s, opticsOf(live), SIZE, finger)).toBe(zOf(3));
		expect(grabbedLayerZ({ ...s, locked3DLayers: [3] }, opticsOf(live), SIZE, finger)).toBe(zOf(1));
		expect(grabbedLayerZ({ ...s, locked3DLayers: [1, 3] }, opticsOf(live), SIZE, finger)).toBeNull();
		expect(grabbedLayerZ({ ...s, hiddenLayers: [3] }, opticsOf(live), SIZE, finger)).toBe(zOf(1));
		expect(grabbedLayerZ(cinema(), opticsOf(live), SIZE, finger)).toBeNull();
		// An animation: the frame on screen, never one that is not being shown.
		expect(grabbedLayerZ({ ...s, isAnimationMode: true, currentLayerIndex: 1 }, opticsOf(live), SIZE, finger)).toBe(zOf(1));
		expect(grabbedLayerZ({ ...s, isAnimationMode: true, currentLayerIndex: 0 }, opticsOf(live), SIZE, finger)).toBeNull();
	});

	it('a layer the camera has reached or left behind hands the drag to the plane the preset looks at, and nothing counts as nearer than a layer still in sight', () => {
		// Forward flies through the layers: the camera ends past all of them.
		let live = startLive(cinema({ cinematicType: 'forward', cinematicSpeed: 1, focalLength: 800, viewZoomOffset: 0 }));
		const front = zOf(4);
		const seen: number[] = [];
		for (let i = 0; i < 2600; i++) {
			const depth = grabDepth(live.state, opticsOf(live), front, live.state.viewZoomOffset);
			expect(depth).toBeGreaterThanOrEqual(250);
			seen.push(depthOfLayer(live, front));
			const step = panStep(live.state, opticsOf(live), SIZE, front, { x: 600, y: 400 }, { x: 610, y: 400 }, 0, 0)!;
			// Dragging right always takes the framing left, by no more than the travel is worth and never by nothing.
			expect(step.x).toBeCloseTo(-10 * depth / 800, 6);
			expect(step.x).toBeLessThan(-10 * 250 / 800 * 0.99);
			expect(Math.abs(step.x)).toBeLessThan(60);
			live = advance(live);
		}
		// The journey did take the camera through that layer and past it.
		expect(Math.min(...seen)).toBeLessThan(0);
		expect(Math.max(...seen)).toBeGreaterThan(1000);
	});
});

describe('the stop that keeps the drawing in sight', () => {
	it('the ink is that of the layers on show which the camera moves', () => {
		const shapes = [square(0, 0, 0, 100), square(1, 500, 300, 50), square(2, -2000, 0, 10), square(3, 0, 4000, 10), square(4, 9000, 0, 10, { isEraser: true })];
		expect(inkBox({ shapes, hiddenLayers: [2], locked3DLayers: [3] })).toEqual({ minX: -100, minY: -100, maxX: 550, maxY: 350 });
		expect(inkBox({ shapes: [], hiddenLayers: [], locked3DLayers: [] })).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
	});

	it('lets the framing leave the ink by most of half a screen, and no further', () => {
		const box = { minX: -300, minY: -200, maxX: 300, maxY: 200 };
		const at = (x: number, y: number) => ({ x, y, z: -300 });
		// On a plane seen at scale 1, half the screen is 600 by 400 world units.
		const stop = (next: { x: number; y: number }, current = at(0, 0)) => limitFraming({ ...next, z: -300 }, current, box, SIZE, 3840, 3840);
		expect(stop({ x: 500, y: -350 })).toEqual(at(500, -350));
		expect(stop({ x: 5000, y: -5000 })).toEqual(at(300 + 480, -200 - 320));
		expect(stop({ x: -5000, y: 5000 })).toEqual(at(-300 - 480, 200 + 320));
		// Seen twice as large, half a screen is half as much of the world.
		expect(limitFraming(at(5000, 0), at(0, 0), box, SIZE, 1920, 3840).x).toBe(300 + 240);
	});

	it('a framing already past the stop is not pulled back: it may come in, not go further out', () => {
		const box = { minX: -300, minY: -200, maxX: 300, maxY: 200 };
		const out = { x: 2000, y: 0, z: 0 };
		expect(limitFraming({ x: 2100, y: 0, z: 0 }, out, box, SIZE, 3840, 3840).x).toBe(2000);
		expect(limitFraming({ x: 1900, y: 0, z: 0 }, out, box, SIZE, 3840, 3840).x).toBe(1900);
		expect(limitFraming({ x: -9000, y: 0, z: 0 }, out, box, SIZE, 3840, 3840).x).toBe(-780);
	});
});

describe('the framing is the drawing\'s', () => {
	it('a dragged framing is saved with the drawing and comes back on opening it', () => {
		const dragged = appReducer(cinema({ shapes: [square(1)] }), { type: 'SET_POINT_OF_INTEREST', payload: { x: -412.5, y: 96.25, z: restFramingZ(cinema()) } });
		expect(dragged.isDirty).toBe(true);
		const file = JSON.parse(JSON.stringify(buildDiorFields(dragged, dragged.projectName)));
		expect(file.pointOfInterest).toEqual({ x: -412.5, y: 96.25, z: -300 });
		const opened = appReducer(cinema(), { type: 'LOAD_PROJECT', payload: file });
		expect(opened.pointOfInterest).toEqual({ x: -412.5, y: 96.25, z: -300 });
		// «Centrar vista» takes it away.
		expect(appReducer(opened, { type: 'CLEAR_POINT_OF_INTEREST' }).pointOfInterest).toBeNull();
	});
});
