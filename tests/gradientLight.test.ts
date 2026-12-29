// The gradient over the whole layer and from a point (v3.62.0): the settings of the layer, what a .dior says of them, and where the
// light falls (canvas/light.ts). That what is seen while drawing is what stays: growingStroke.test.ts and
// e2e/newInterfaceGradient.spec.ts.
import { describe, expect, it } from 'vitest';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { layerLight, lightWithin, type Light } from '../src/components/strata/canvas/light';
import { LIGHT_REACH } from '../src/constants/palette';
import { mergeChangesGradient } from '../src/utils/mergeLayers';
import { base, blob, diffKeys, diorOf, eraser, picture, richState, run, stroke, straight, type Action } from './helpers/fixtures';
import type { AppState, LayerGradParams, Shape } from '../src/types/strataTypes';

const grad: Action = { type: 'SET_PALETTE_MODE', payload: 'grad' };
const spread = (payload: { whole: boolean } | { radial: boolean }): Action => ({ type: 'SET_PALETTE_GRADIENT_SPREAD', payload });
const lit: Action[] = [grad, spread({ whole: true }), spread({ radial: true }), { type: 'SET_PALETTE_GRADIENT_LIGHT', payload: { x: -.3, y: .5 } }, { type: 'COMMIT_PALETTE_GRADIENT' }];
const NEW = { whole: true, radial: true, lightX: -.3, lightY: .5 };
const load = (payload: unknown): AppState => run(base(), { type: 'LOAD_PROJECT', payload: payload as never });
const undo: Action = { type: 'UNDO' }, redo: Action = { type: 'REDO' };

describe('the settings of the layer', () => {
	it('each switch is one undo step, repaints what is drawn, and off it leaves the file as it was', () => {
		const before = run(richState(1), grad), steps = before.historyIndex, on = run(before, spread({ whole: true }));
		expect(on.layerGradParams[1]).toMatchObject({ whole: true });
		expect(on.historyIndex).toBe(steps + 1);
		expect(diffKeys(diorOf(before), diorOf(on))).toEqual(['layerGradParams']);
		expect(diorOf(run(on, undo)).layerGradParams).toEqual(diorOf(before).layerGradParams);
		expect(run(on, undo, redo).layerGradParams[1]).toMatchObject({ whole: true });
		const both = run(on, spread({ radial: true }));
		expect(both.layerGradParams[1]).toMatchObject({ whole: true, radial: true });
		expect(diorOf(run(both, spread({ radial: false }), spread({ whole: false }))).layerGradParams).toEqual({ ...(diorOf(before).layerGradParams as object), 1: diorOf(run(before, spread({ whole: false }))).layerGradParams![1 as never] });
		expect(JSON.stringify(diorOf(run(both, spread({ radial: false }), spread({ whole: false }))))).not.toMatch(/whole|radial/);
	});

	it('the light is a drag: nothing of it in the history until it is let go, and then one step', () => {
		const before = run(richState(1), grad, spread({ radial: true })), dragged = run(before, { type: 'SET_PALETTE_GRADIENT_LIGHT', payload: { x: .1, y: 0 } }, { type: 'SET_PALETTE_GRADIENT_LIGHT', payload: { x: .4, y: -.2 } });
		expect(dragged.historyIndex).toBe(before.historyIndex);
		const done = run(dragged, { type: 'COMMIT_PALETTE_GRADIENT' });
		expect(done.historyIndex).toBe(before.historyIndex + 1);
		expect(done.layerGradParams[1]).toMatchObject({ lightX: .4, lightY: -.2 });
		expect(run(done, undo).layerGradParams[1]).toEqual(before.layerGradParams[1]);
	});

	it('with «Aplicar a todas» they reach every layer, in one step', () => {
		const s = run(richState(1), grad, { type: 'TOGGLE_PALETTE_APPLY_TO_ALL' }), all = run(s, spread({ whole: true }), spread({ radial: true }));
		for (const i of [0, 1, 2]) expect(all.layerGradParams[i]).toMatchObject({ whole: true, radial: true });
		expect(all.historyIndex).toBe(s.historyIndex + 2);
	});

	it('duplicating, reordering and merging keep them; merging says that the light moves', () => {
		const s = run(richState(1), ...lit);
		expect(run(s, { type: 'DUPLICATE_LAYER', payload: 1 }).layerGradParams[2]).toMatchObject(NEW);
		expect(run(s, { type: 'MOVE_LAYER_TO', payload: { fromIndex: 1, toIndex: 0 } }).layerGradParams[0]).toMatchObject(NEW);
		expect(mergeChangesGradient(run(s, { type: 'SET_CURRENT_LAYER', payload: 2 }))).toBe(true);
		const above = run(s, { type: 'SET_CURRENT_LAYER', payload: 2 }, grad, { type: 'MERGE_LAYER_DOWN' });
		expect(above.layerGradParams[1]).toMatchObject(NEW);
	});
});

describe('.dior', () => {
	it('saved and opened again they are the same, and so is the next file', () => {
		const s = run(richState(1), ...lit), saved = diorOf(s), opened = load(saved);
		expect(opened.layerGradParams[1]).toMatchObject(NEW);
		expect(diorOf(opened).layerGradParams).toEqual(saved.layerGradParams);
	});

	it('a file from before comes back with nothing of this', () => {
		const old = { ...diorOf(run(richState(1), grad)), layerGradParams: { 1: { angle: 60, intensity: .5, gradType: 'solid' } } };
		expect(load(old).layerGradParams[1]).toEqual({ angle: 60, intensity: .5, gradType: 'solid' });
		expect(Object.keys(load(old).layerGradParams[1])).toEqual(['angle', 'intensity', 'gradType']);
	});

	it('what is damaged is left out, and a light out of the ball goes back to its edge', () => {
		const of = (params: object) => load({ ...diorOf(run(richState(1), grad)), layerGradParams: { 1: { angle: 60, intensity: .5, gradType: 'solid', ...params } } }).layerGradParams[1];
		expect(of({ whole: 'yes', radial: 1, lightX: 'a', lightY: .2 })).toEqual({ angle: 60, intensity: .5, gradType: 'solid' });
		const far = of({ radial: true, lightX: 30, lightY: 40 });
		expect(Math.hypot(far.lightX!, far.lightY!)).toBeCloseTo(LIGHT_REACH, 9);
		expect(far.lightY! / far.lightX!).toBeCloseTo(4 / 3, 9);
	});
});

// ── Where it falls ──────────────────────────────────────────────────────────────────────────────
const none = { x: 0, y: 0 };
/** The DRAW view: `zoom`, `rot`, and where the origin of the drawing is. */
const view = (zoom = 1, rot = 0, x = 0, y = 0, more: object = {}) => createLayerProjector({ z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, {
	isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: zoom, viewPan: none, centerXScreen: x, centerYScreen: y, distortCenterX: x, distortCenterY: y,
	camRot: rot, cosR: Math.cos(rot), sinR: Math.sin(rot), poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: '', shake: none, ...more,
} as unknown as Parameters<typeof createLayerProjector>[1]);
const box = (id: string, x: number, y: number, w: number, h: number): Shape => ({ ...blob(id), points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }] });
const params = (more: Partial<LayerGradParams> = {}): LayerGradParams => ({ angle: 0, intensity: .5, gradType: 'solid', whole: true, ...more });
/** How far along the gradient a point is: 0 at the light, 1 where it ends. */
const along = (l: Light, x: number, y: number) => {
	if (l.r === undefined) { const dx = l.bx - l.ax, dy = l.by - l.ay; return ((x - l.ax) * dx + (y - l.ay) * dy) / (dx * dx + dy * dy); }
	// The circle that goes from the light to the edge and has the point on it: centre a + t (b - a), radius t r.
	const dx = x - l.ax, dy = y - l.ay, ex = l.bx - l.ax, ey = l.by - l.ay, A = ex * ex + ey * ey - l.r * l.r, B = dx * ex + dy * ey, C = dx * dx + dy * dy;
	return (B - Math.sqrt(B * B - A * C)) / A;
};

describe('the light of a whole layer', () => {
	const shapes = [box('a', 0, 0, 40, 60), box('b', 300, 100, 50, 20), box('c', -100, 180, 30, 30)];

	it('goes from the farthest piece to the farthest piece in the direction chosen', () => {
		const right = layerLight(shapes, params(), view())!, down = layerLight(shapes, params({ angle: 90 }), view())!, slant = layerLight(shapes, params({ angle: 45 }), view())!;
		expect([along(right, -100, 180), along(right, 350, 0)].map(v => +v.toFixed(9))).toEqual([0, 1]);
		expect([along(down, 7, 0), along(down, -80, 210)].map(v => +v.toFixed(9))).toEqual([0, 1]);
		const all = shapes.flatMap(s => s.points).map(p => along(slant, p.x, p.y));
		expect(Math.min(...all)).toBeCloseTo(0, 9);
		expect(Math.max(...all)).toBeCloseTo(1, 9);
	});

	it('from a point: the last piece all around is where it ends, and the light is where the ball is', () => {
		const middle = layerLight(shapes, params({ radial: true }), view())!, all = shapes.flatMap(s => s.points);
		expect([middle.ax, middle.ay]).toEqual([125, 105]);
		expect(Math.max(...all.map(p => along(middle, p.x, p.y)))).toBeCloseTo(1, 9);
		const side = layerLight(shapes, params({ radial: true, lightX: -.5, lightY: .25 }), view())!;
		expect([side.bx, side.by, side.r]).toEqual([125, 105, middle.r]);
		expect(side.ax).toBeCloseTo(125 - .5 * side.r!, 9);
		expect(side.ay).toBeCloseTo(105 + .25 * side.r!, 9);
	});

	it('what erases, a picture and what is drawn inside do not count; alone, what is inside does', () => {
		const far = { ...box('in', 2000, 2000, 50, 50), isDrawInside: true }, goma = { ...eraser('e'), points: [{ x: -900, y: -900 }, { x: 900, y: 900 }, { x: 0, y: 900 }] };
		expect(layerLight([...shapes, goma, picture('p', 'i', 5000, 0), far], params(), view())).toEqual(layerLight(shapes, params(), view()));
		expect(layerLight([far], params(), view())).not.toBeNull();
		expect(layerLight([goma], params(), view())).toBeNull();
	});

	it('a Uniforme stroke counts with its width, and a loose dot with its own', () => {
		const line = stroke('u', 'uniform', straight(0), 20), dot: Shape = { ...stroke('d', 'tapered', [{ x: 500, y: 0 }, { x: 500.1, y: .1 }], 40) };
		const l = layerLight([line, dot], params(), view())!;
		expect(l.ax).toBeCloseTo(-10, 6);
		expect(l.bx).toBeCloseTo(520, 6);
	});

	it('null over each shape, and in a layer with nothing drawn', () => {
		expect(layerLight(shapes, params({ whole: undefined }), view())).toBeNull();
		expect(layerLight(shapes, undefined, view())).toBeNull();
		expect(layerLight([], params(), view())).toBeNull();
	});

	it('moving and coming closer only move it; it does not turn with the view, and its ends are measured again', () => {
		for (const more of [{ angle: 30 }, { radial: true, lightX: .3, lightY: -.2 }]) {
			const near = layerLight(shapes, params(more), view(1))!, far = layerLight(shapes, params(more), view(3, 0, 640, 410))!;
			for (const [x, y] of [[0, 0], [330, 110], [-90, 200]]) expect(along(far, 640 + 3 * x, 410 + 3 * y)).toBeCloseTo(along(near, x, y), 6);
		}
		const turned = layerLight(shapes, params({ angle: 30 }), view(1, .7))!, seen = shapes.flatMap(s => s.points).map(p => { const q = view(1, .7).point(p.x, p.y); return along(turned, q.x, q.y); });
		expect(Math.atan2(turned.by - turned.ay, turned.bx - turned.ax)).toBeCloseTo(Math.PI / 6, 9);
		expect(Math.min(...seen)).toBeCloseTo(0, 5);
		expect(Math.max(...seen)).toBeCloseTo(1, 5);
	});

	it('under a lens each point goes where it goes', () => {
		const lens = view(1, 0, 400, 300, { isCinematic: true, distortionK: .2 });
		if (lens.isStraight) return;
		const l = layerLight(shapes, params(), lens)!, seen = shapes.flatMap(s => s.points).map(p => { const q = lens.point(p.x, p.y); return along(l, q.x, q.y); });
		expect(Math.min(...seen)).toBeCloseTo(0, 9);
		expect(Math.max(...seen)).toBeCloseTo(1, 9);
	});
});

describe('seen from within a text', () => {
	const at = (m: readonly number[], x: number, y: number) => [x * m[0] + y * m[2] + 300, x * m[1] + y * m[3] + 90];
	const turned = [1.6 * Math.cos(.5), 1.6 * Math.sin(.5), -1.6 * Math.sin(.5), 1.6 * Math.cos(.5)] as const, mirrored = [-2, 0, 0, 2] as const, stretched = [2, .3, -.4, .7] as const;
	const line: Light = { ax: 20, ay: 40, bx: 500, by: 260 }, round: Light = { ax: 200, ay: 60, bx: 280, by: 100, r: 400 };

	it('every point has the same place along the gradient', () => {
		for (const m of [turned, mirrored, stretched]) for (const light of [line, round]) {
			const local = lightWithin(light, m, 300, 90);
			if (light === round && m === stretched) { expect(local).toBeNull(); continue; }
			for (const [x, y] of [[0, 0], [50, -20], [-33, 47]]) { const [sx, sy] = at(m, x, y); expect(along(local!, x, y)).toBeCloseTo(along(light, sx, sy), 6); }
		}
	});
});
