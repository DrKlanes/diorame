// One or two points on the canvas in a CINEMA preset, event by event (canvas/cinemaGesture.ts): one drags the framing,
// two drag it and move the camera's distance at once. The maths of each is cinemaPan.test.ts and cinemaDistance.test.ts;
// real touches on the built app are e2e/cinema.spec.ts; the canvas's own pointer and touch handlers, which this does
// not go through, are handlers.characterization.test.ts.
import { describe, it, expect } from 'vitest';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { CINEMA_VIEW_DEFAULTS, VIEW_ZOOM_RANGE } from '../src/constants/cinemaView';
import { createFramingGesture, PINCH_SLOP } from '../src/components/strata/canvas/cinemaGesture';
import { framingOf, type Framing } from '../src/components/strata/canvas/cinemaPan';
import { layerScaleOf } from '../src/utils/parallaxFrame';
import type { AppState, Shape } from '../src/types/strataTypes';
import { SIZE, advance, cinema, opticsOf, project, startLive, type Live } from './helpers/cinemaLive';

const SLOP = 10;
const CENTRE = { x: SIZE.w / 2, y: SIZE.h / 2 };
const zOf = (layer: number) => layer * -BASE_DEPTH_STEP;
const square = (layer: number, half = 3000): Shape => ({
	id: `sq-${layer}`, color: '#222222', zIndex: zOf(layer),
	points: [{ x: -half, y: -half }, { x: half, y: -half }, { x: half, y: half }, { x: -half, y: half }],
	isEraser: false, isDrawInside: false, isDrawBehind: false,
});
// Two fingers level with each other, `half` to each side of a centre.
const fingers = (half: number, cx = CENTRE.x, cy = CENTRE.y) => [{ x: cx - half, y: cy }, { x: cx + half, y: cy }];

/** The gesture on a preset that is running: what it sets goes into the state the next frame is made from. */
const rig = (patch: Partial<AppState> = {}, running = false) => {
	let live: Live = startLive(cinema(patch), 0.9);
	const framings: Framing[] = [];
	const distances: number[] = [];
	let disarmed = 0;
	const gesture = createFramingGesture({
		getState: () => live.state,
		getOptics: () => opticsOf(live),
		getSize: () => SIZE,
		setFraming: framing => { framings.push(framing); live = { ...live, state: { ...live.state, pointOfInterest: framing } }; },
		setDistance: offset => { distances.push(offset); live = { ...live, state: { ...live.state, viewZoomOffset: offset } }; },
		disarmDoubleTap: () => { disarmed++; },
	});
	return {
		gesture, framings, distances,
		move: (points: { x: number; y: number }[]) => { gesture.move(points); if (running) live = advance(live); },
		live: () => live,
		state: () => live.state,
		disarmed: () => disarmed,
	};
};
// The scale the render gives the middle layer of the scene, the plane a preset without a point of interest looks at.
const middleScale = (r: ReturnType<typeof rig>) => {
	const s = r.state();
	return layerScaleOf({ index: (s.totalLayers - 1) / 2, locked: false }, {
		focalLength: s.focalLength, viewZoomOffset: s.viewZoomOffset, layerSpacingFactor: s.layerSpacingFactor, cameraZ: r.live().camera.z,
	})!.scale;
};

describe('one finger drags the framing', () => {
	it('a tap that trembles is a tap: nothing moves and the double tap is left alone', () => {
		const r = rig();
		r.gesture.set([{ x: 500, y: 300 }], SLOP);
		for (const [dx, dy] of [[2, 1], [5, -3], [7, 6], [-4, 8], [0, 0]]) r.move([{ x: 500 + dx, y: 300 + dy }]);
		r.gesture.set([], 0);
		expect(r.framings).toEqual([]);
		expect(r.distances).toEqual([]);
		expect(r.disarmed()).toBe(0);
		expect(r.gesture.isLive()).toBe(false);
	});

	it('what is under the finger follows it, and the others go at their parallax', () => {
		const r = rig({ shapes: [square(1), square(3)] });
		const start = r.live();
		const from = { x: 500, y: 300 }, to = { x: 760, y: 420 };
		r.gesture.set([from], SLOP);
		// Leaves the slop at (512, 300): the drag counts from there.
		r.move([{ x: 512, y: 300 }]);
		expect(r.framings).toEqual([]);
		for (let i = 1; i <= 20; i++) r.move([{ x: 512 + (to.x - 512) * i / 20, y: 300 + (to.y - 300) * i / 20 }]);
		const by = { x: r.state().pointOfInterest!.x, y: r.state().pointOfInterest!.y };
		// Layer 3 was under the finger: it moved what the finger did. Layer 1, further away, moved less.
		const near = { was: project(start, zOf(3), { x: 0, y: 0 }), is: project(start, zOf(3), { x: 0, y: 0 }, by) };
		const far = { was: project(start, zOf(1), { x: 0, y: 0 }), is: project(start, zOf(1), { x: 0, y: 0 }, by) };
		expect(near.is.x - near.was.x).toBeCloseTo(to.x - 512, 4);
		expect(near.is.y - near.was.y).toBeCloseTo(to.y - 300, 4);
		expect(far.is.x - far.was.x).toBeGreaterThan(50);
		expect(far.is.x - far.was.x).toBeLessThan((to.x - 512) * 0.9);
		expect(r.distances).toEqual([]);
	});

	it('starts without a jump and is never half of a double tap', () => {
		const r = rig();
		r.gesture.set([{ x: 500, y: 300 }], SLOP);
		r.move([{ x: 506, y: 300 }]);
		r.move([{ x: 511, y: 300 }]);
		expect(r.disarmed()).toBe(1);
		expect(r.framings).toEqual([]);
		r.move([{ x: 513, y: 300 }]);
		expect(r.framings.length).toBe(1);
		// Two pixels of finger, not the thirteen since it landed.
		expect(Math.abs(r.framings[0].x)).toBeLessThan(4);
		expect(Math.abs(r.framings[0].x)).toBeGreaterThan(1);
	});

	it('the first drag makes the point where the presets already centre; a later one keeps the depth of the point there is', () => {
		const a = rig({ totalLayers: 4, layerPositions: [0, 0.4, 5, 9] });
		const rest = framingOf(a.state());
		a.gesture.set([{ x: 500, y: 300 }], SLOP);
		for (let i = 1; i <= 10; i++) a.move([{ x: 500 + i * 15, y: 300 }]);
		expect(a.state().pointOfInterest!.z).toBe(rest.z);
		expect(a.state().pointOfInterest!.y).toBeCloseTo(0, 9);

		const b = rig({ pointOfInterest: { x: 80, y: -40, z: -600 } });
		b.gesture.set([{ x: 500, y: 300 }], SLOP);
		for (let i = 1; i <= 10; i++) b.move([{ x: 500, y: 300 + i * 15 }]);
		expect(b.state().pointOfInterest!.z).toBe(-600);
		expect(b.state().pointOfInterest!.x).toBeCloseTo(80, 9);
		expect(b.state().pointOfInterest!.y).toBeLessThan(-40);
	});

	it('lifting leaves everything where it was, and the next drag goes on from there', () => {
		const r = rig();
		r.gesture.set([{ x: 500, y: 300 }], SLOP);
		for (let i = 1; i <= 10; i++) r.move([{ x: 500 + i * 15, y: 300 }]);
		const held = r.state().pointOfInterest, steps = r.framings.length;
		r.gesture.set([], 0);
		r.move([{ x: 900, y: 600 }]);
		expect(r.state().pointOfInterest).toBe(held);
		r.gesture.set([{ x: 200, y: 200 }], SLOP);
		r.move([{ x: 200, y: 215 }]);
		expect(r.framings.length).toBe(steps);
		r.move([{ x: 200, y: 230 }]);
		expect(r.state().pointOfInterest!.x).toBeCloseTo(held!.x, 9);
		expect(r.state().pointOfInterest!.y).toBeLessThan(held!.y);
	});

	it('the preset goes on with its movement under the drag', () => {
		for (const cinematicType of ['forward', 'twist', 'arc', 'crane'] as const) {
			const r = rig({ cinematicType }, true);
			let alone = r.live();
			r.gesture.set([{ x: 500, y: 300 }], SLOP);
			for (let i = 1; i <= 60; i++) {
				r.move([{ x: 500 + i * 4, y: 300 + i * 2 }]);
				alone = advance(alone);
			}
			const poi = r.state().pointOfInterest!;
			// Same clock, same depth and roll; in x and y, the same swing around a point that has moved.
			expect(r.live().time).toBe(alone.time);
			expect(r.live().camera.z).toBeCloseTo(alone.camera.z, 9);
			expect(r.live().camera.rotation).toBeCloseTo(alone.camera.rotation, 12);
			expect(r.live().camera.x - poi.x).toBeCloseTo(alone.camera.x, 6);
			expect(r.live().camera.y - poi.y).toBeCloseTo(alone.camera.y, 6);
			expect(Math.abs(poi.x)).toBeGreaterThan(50);
		}
	});

	it('stops before the drawing is lost from sight', () => {
		const r = rig({ shapes: [square(2, 200)] });
		for (let pass = 0; pass < 40; pass++) {
			r.gesture.set([{ x: 100, y: 400 }], SLOP);
			for (let i = 1; i <= 20; i++) r.move([{ x: 100 + i * 50, y: 400 }]);
			r.gesture.set([], 0);
		}
		// Dragging right takes the framing left: it stops most of half a screen past the ink's left edge.
		const x = r.state().pointOfInterest!.x;
		expect(x).toBeLessThan(-200);
		expect(x).toBeGreaterThan(-200 - SIZE.w);
		const edge = project(r.live(), zOf(2), { x: -200, y: 0 });
		expect(edge.x).toBeLessThan(SIZE.w);
		expect(edge.x).toBeGreaterThan(SIZE.w / 2);
	});
});

describe('two fingers drag and zoom at once', () => {
	it('travelling together they drag, and the distance stays', () => {
		const r = rig({ shapes: [square(2)] });
		const start = r.live();
		r.gesture.set(fingers(100), SLOP);
		expect(r.disarmed()).toBe(1);
		for (let i = 1; i <= 30; i++) r.move(fingers(100, CENTRE.x + i * 12, CENTRE.y + i * 8));
		expect(r.distances).toEqual([]);
		const by = r.state().pointOfInterest!;
		const was = project(start, zOf(2), { x: 0, y: 0 }), is = project(start, zOf(2), { x: 0, y: 0 }, by);
		// Anchored once the centre has left the slop, one step in (12, 8).
		expect(is.x - was.x).toBeCloseTo(29 * 12, 4);
		expect(is.y - was.y).toBeCloseTo(29 * 8, 4);
	});

	it('a pinch in the middle of the screen moves the distance and not the framing', () => {
		const r = rig({ cinematicType: 'crane', cinematicSpeed: 0 });
		const before = middleScale(r);
		r.gesture.set(fingers(75), SLOP);
		// Ten pixels of change in the fingers' distance are a tremble, not a pinch.
		expect(PINCH_SLOP).toBe(10);
		r.move(fingers(80));
		expect(r.distances).toEqual([]);
		for (let half = 85; half <= 150; half += 5) r.move(fingers(half));
		expect(r.distances.length).toBeGreaterThan(5);
		expect(r.state().viewZoomOffset).toBeGreaterThan(CINEMA_VIEW_DEFAULTS.viewZoomOffset);
		// Anchored once the fingers have left the slop (85 → 150 from the centre: 170 → 300 px apart).
		expect(middleScale(r) / before).toBeCloseTo(300 / 170, 2);
		expect(r.framings).toEqual([]);
	});

	it('the plane the preset looks at grows as the fingers do, and what is under them stays under them', () => {
		const r = rig({ cinematicType: 'crane', cinematicSpeed: 0 });
		const z = framingOf(r.state()).z;
		const before = middleScale(r);
		// The fingers land well off the middle; this point of the plane is under their centre when the pinch starts.
		const at = { x: 860, y: 250 };
		r.gesture.set(fingers(85, at.x, at.y), SLOP);
		r.move(fingers(96, at.x, at.y));
		const start = r.live();
		const world = (() => {
			const scale = before;
			return { x: start.camera.x + (at.x - CENTRE.x) / scale, y: start.camera.y + (at.y - CENTRE.y) / scale };
		})();
		expect(project(start, z, world).x).toBeCloseTo(at.x, 6);
		for (let half = 100; half <= 192; half += 4) r.move(fingers(half, at.x, at.y));
		expect(middleScale(r) / before).toBeCloseTo(192 / 96, 2);
		// The frame the pinch started on, with the camera at the distance and the framing it ended with.
		const near: Live = { ...start, state: { ...start.state, viewZoomOffset: r.state().viewZoomOffset } };
		const drifted = project(near, z, world), kept = project(near, z, world, r.state().pointOfInterest!);
		expect(Math.hypot(drifted.x - at.x, drifted.y - at.y)).toBeGreaterThan(200);
		expect(kept.x).toBeCloseTo(at.x, 3);
		expect(kept.y).toBeCloseTo(at.y, 3);
		expect(r.framings.length).toBeGreaterThan(5);
	});

	it('fingers together take the camera away, down to the limit of the slider, and back', () => {
		const r = rig();
		r.gesture.set(fingers(200), SLOP);
		for (let half = 180; half >= 20; half -= 20) r.move(fingers(half));
		expect(r.state().viewZoomOffset).toBe(VIEW_ZOOM_RANGE.min);
		r.move(fingers(180));
		expect(r.state().viewZoomOffset).toBeGreaterThan(VIEW_ZOOM_RANGE.min);
	});

	it('the zoom is the value outright: the same fingers give the same distance, whatever came between', () => {
		const a = rig(), b = rig();
		a.gesture.set(fingers(100), SLOP); b.gesture.set(fingers(100), SLOP);
		a.move(fingers(112)); b.move(fingers(112));
		for (const half of [130, 180, 90, 160]) a.move(fingers(half));
		b.move(fingers(160));
		expect(a.state().viewZoomOffset).toBe(b.state().viewZoomOffset);
	});

	it('from one finger to two and back to one, nothing jumps', () => {
		const r = rig({ shapes: [square(2)] });
		r.gesture.set([{ x: 400, y: 300 }], SLOP);
		for (let i = 1; i <= 10; i++) r.move([{ x: 400 + i * 12, y: 300 }]);
		const one = { framing: r.state().pointOfInterest, steps: r.framings.length };

		// The second finger lands far away: the centre of the two is nowhere near the first.
		const two = [{ x: 520, y: 300 }, { x: 900, y: 620 }];
		r.gesture.set(two, SLOP);
		r.move(two);
		expect(r.state().pointOfInterest).toBe(one.framing);
		expect(r.distances).toEqual([]);
		// Both travel: the drag goes on, by what their centre moves.
		for (let i = 1; i <= 10; i++) r.move(two.map(p => ({ x: p.x + i * 6, y: p.y })));
		expect(r.framings.length).toBe(one.steps + 10);
		const both = { framing: r.state().pointOfInterest!, distance: r.state().viewZoomOffset };
		expect(both.framing.x).toBeLessThan(one.framing!.x);

		// One lifts: the other is nowhere near the centre they had.
		const left = [{ x: 960, y: 620 }];
		r.gesture.set(left, SLOP);
		r.move(left);
		expect(r.state().pointOfInterest).toBe(both.framing);
		expect(r.state().viewZoomOffset).toBe(both.distance);
		r.move([{ x: 980, y: 620 }]);
		expect(r.state().pointOfInterest!.x).toBeLessThan(both.framing.x);
		expect(r.state().viewZoomOffset).toBe(both.distance);

		r.gesture.set([], 0);
		expect(r.state().viewZoomOffset).toBe(both.distance);
		expect(r.gesture.isLive()).toBe(false);
	});

	it('a second finger landing again zooms from where the camera is, with no jump', () => {
		const r = rig();
		r.gesture.set(fingers(80), SLOP);
		for (let half = 95; half <= 140; half += 15) r.move(fingers(half));
		r.gesture.set([fingers(140)[0]], SLOP);
		const held = r.state().viewZoomOffset;
		r.gesture.set(fingers(300), SLOP);
		r.move(fingers(300));
		expect(r.state().viewZoomOffset).toBe(held);
		r.move(fingers(320));
		expect(r.state().viewZoomOffset).toBeGreaterThan(held);
		expect(r.state().viewZoomOffset - held).toBeLessThan(700);
	});

	it('two fingers are never half of a double tap; one finger that does not drag leaves it alone', () => {
		const r = rig();
		r.gesture.set([fingers(60)[0]], SLOP);
		expect(r.disarmed()).toBe(0);
		r.gesture.set(fingers(60), SLOP);
		expect(r.disarmed()).toBe(1);
		r.gesture.set([], 0);
		r.gesture.set([fingers(60)[0]], SLOP);
		r.gesture.set([], 0);
		expect(r.disarmed()).toBe(1);
	});

	it('three fingers do nothing, and end what was under way', () => {
		const r = rig();
		const three = (half: number) => [...fingers(half), { x: 600, y: 200 }];
		r.gesture.set(three(60), SLOP);
		for (let half = 70; half <= 160; half += 10) r.move(three(half));
		expect(r.framings).toEqual([]);
		expect(r.distances).toEqual([]);

		r.gesture.set(fingers(60), SLOP);
		for (let half = 75; half <= 105; half += 15) r.move(fingers(half));
		expect(r.gesture.isLive()).toBe(true);
		r.gesture.set(three(105), SLOP);
		expect(r.gesture.isLive()).toBe(false);
	});
});
