// The axis of the symmetry: one mirror for everything (utils/symmetryAxis.ts), and where its handles go (newui/axis/place.ts).
import { describe, expect, it } from 'vitest';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { liveBrushShapes } from '../src/components/strata/canvas/liveBrushShapes';
import { renderLiveStroke } from '../src/components/strata/canvas/renderLiveStroke';
import { gripAt, handlesAt, magnet, moveTo, onAxis, roomOf, turnTo, type View } from '../src/components/strata/newui/axis/place';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import type { AppState, Point, Shape } from '../src/types/strataTypes';
import { buildAutosaveData } from '../src/utils/diorPayload';
import { CENTRED_AXIS, mirrorOf, type SymmetryAxis } from '../src/utils/symmetryAxis';
import { STROKE_CASES } from './helpers/commitStrokeCases';

const TILTED: SymmetryAxis = { angle: 0.7, offset: 55 };
const wave: Point[] = Array.from({ length: 50 }, (_, i) => ({ x: -200 + i * 6, y: 40 * Math.sin(i / 5), pressure: 0.5 }));
const withoutId = (shapes: Shape[]) => shapes.map(({ id: _id, ...rest }) => rest);
const made = (points: Point[], state: AppState) => { const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, 0); return withoutId([shapeOriginal, shapeMirrored!]); };
const on = (more: Partial<AppState>): AppState => ({ ...initialState, isSymmetryEnabled: true, ...more });

describe('the mirror', () => {
	it('in the centre and upright it is the one of always: x changes its sign, and nothing else', () => {
		const mirror = mirrorOf({ isSymmetryEnabled: true, symmetryAxis: CENTRED_AXIS })!;
		for (const p of [...wave, { x: 0, y: -0, pressure: 1 }]) {
			expect(mirror.point(p)).toStrictEqual({ ...p, x: -p.x });
		}
		expect(mirror).toMatchObject({ xx: -1, xy: 0, x0: 0, yy: 1, y0: 0 });
		expect(mirrorOf({ isSymmetryEnabled: false, symmetryAxis: TILTED })).toBeNull();
	});

	it('every stroke recorded with symmetry comes out to the bit with the axis in the centre', () => {
		const cases = STROKE_CASES.filter(k => k.state.isSymmetryEnabled);
		expect(cases.length).toBeGreaterThan(10);
		for (const { points, state } of cases) expect(made(points, { ...initialState, ...state, symmetryAxis: CENTRED_AXIS } as AppState)).toStrictEqual(made(points, { ...initialState, ...state, symmetryAxis: undefined } as never));
	});

	it('tilted: twice is back where it was, the axis does not move, and it is half way between the two sides', () => {
		const mirror = mirrorOf({ isSymmetryEnabled: true, symmetryAxis: TILTED })!, view: View = { x: 0, y: 0, zoom: 1 };
		for (const p of wave) {
			const q = mirror.point(p), back = mirror.point(q), foot = onAxis(view, TILTED, p);
			expect(Math.hypot(back.x - p.x, back.y - p.y)).toBeLessThan(1e-9);
			expect(Math.hypot((p.x + q.x) / 2 - foot.x, (p.y + q.y) / 2 - foot.y)).toBeLessThan(1e-9);
			expect(q.pressure).toBe(p.pressure);
		}
	});
});

describe('with the axis tilted, what is seen under the pen is what stays', () => {
	it.each(['ink', 'cleanInk', 'tapered', 'uniform'] as const)('Pincel, %s', brushMode => {
		const state = on({ tool: 'brush', brushMode, symmetryAxis: TILTED }), mirror = mirrorOf(state)!;
		for (const n of [2, 9, wave.length]) expect(withoutId(liveBrushShapes(wave.slice(0, n), state, 0, null)!)).toEqual(made(wave.slice(0, n), state));
		const [one, other] = made(wave, state);
		expect(other.originalPoints).toEqual(one.originalPoints!.map(mirror.point));
	});

	it.each(['blob', 'eraser'] as const)('%s', tool => {
		const state = on({ tool, blobSmoothing: false, symmetryAxis: TILTED }), asked: Point[] = [];
		const ctx = new Proxy({}, { get: () => () => {}, set: () => true }) as CanvasRenderingContext2D;
		renderLiveStroke(ctx, wave, (x, y) => { asked.push({ x, y }); return { x, y, scale: 1, opacity: 1 }; }, { ...state, mirror: mirrorOf(state), viewZoom: 1 });
		const [one, other] = made(wave, state);
		expect(asked).toEqual([...one.points, ...other.points].map(({ x, y }) => ({ x, y })));
		if (tool === 'eraser') expect(other.eraserPolygon).toEqual(one.eraserPolygon!.map(mirrorOf(state)!.point));
	});
});

describe('the axis in the state', () => {
	const move = { type: 'SET_SYMMETRY_AXIS', payload: TILTED } as const;
	const drawn = appReducer(on({ tool: 'brush' }), { type: 'ADD_SHAPES', payload: made(wave, on({ tool: 'brush' })).map((s, i) => ({ ...s, id: `s${i}` })) });

	it('moving it changes nothing drawn, is no step of undo, does not dirty and is not in the .dior', () => {
		const clean = { ...drawn, isDirty: false }, moved = appReducer(clean, move);
		expect(moved).toStrictEqual({ ...clean, symmetryAxis: TILTED });
		expect(JSON.stringify(buildAutosaveData(moved))).not.toContain('symmetryAxis');
		expect(appReducer(moved, { type: 'UNDO' }).symmetryAxis).toEqual(TILTED);
	});

	it('it does not move during a stroke', () => {
		const drawing = appReducer(drawn, { type: 'SET_DRAWING_ACTIVE', payload: true });
		expect(appReducer(drawing, move)).toBe(drawing);
	});

	it('another drawing, or a blank one, starts with it in the centre', () => {
		const moved = appReducer(drawn, move);
		expect(appReducer(moved, { type: 'CLEAR_CANVAS' }).symmetryAxis).toEqual(CENTRED_AXIS);
		expect(appReducer(moved, { type: 'LOAD_PROJECT', payload: JSON.parse(JSON.stringify(buildAutosaveData(moved))) }).symmetryAxis).toEqual(CENTRED_AXIS);
	});
});

describe('the handles', () => {
	const SCREENS = [[1180, 820], [1180, 740], [820, 1180], [1366, 1024], [390, 700]] as const;
	it('are always on the screen, clear of the edges, the layers, the tools and the palette, whatever the view', () => {
		for (const [w, h] of SCREENS) for (let i = 0; i < 400; i++) {
			const room = roomOf(w, h, 62, 146), view = { x: w / 2 + Math.sin(i) * 3000, y: h / 2 + Math.cos(i * 1.7) * 3000, zoom: 0.2 + (i % 9) };
			const axis = { angle: ((i % 37) / 37 - 0.5) * Math.PI, offset: Math.sin(i * 2.3) * 500 }, { middle, turns } = handlesAt(view, axis, room, null);
			for (const p of [gripAt(view, axis, room), middle, ...turns]) {
				expect(p.x).toBeGreaterThanOrEqual(33);
				expect(p.x).toBeLessThanOrEqual(w - 145);
				expect(p.y).toBeGreaterThanOrEqual(87);
				expect(p.y).toBeLessThanOrEqual(h - 175);
			}
		}
	});

	it('at rest, the axis of always has its handle at the top; lying down, on the left', () => {
		const room = roomOf(1180, 820, 62, 146), view = { x: 590, y: 410, zoom: 1 };
		expect(gripAt(view, CENTRED_AXIS, room)).toEqual({ x: 590, y: 88 });
		expect(gripAt(view, { angle: Math.PI / 2, offset: 0 }, room).x).toBeCloseTo(76);
	});

	it('it catches on the centre, upright and lying down, exactly, and lets go without a jump', () => {
		const room = roomOf(1180, 820, 62, 146), view = { x: 590, y: 410, zoom: 2 }, { inner } = handlesAt(view, CENTRED_AXIS, room, null), middle = { x: 590, y: 410 };
		expect(moveTo(view, 0, { x: 594, y: 300 }, inner)).toMatchObject({ axis: CENTRED_AXIS, caught: true });
		expect(moveTo(view, 0, { x: 650, y: 300 }, inner).axis).toEqual({ angle: 0, offset: 30 });
		expect(turnTo(view, 0.03, middle)).toMatchObject({ axis: CENTRED_AXIS, caught: true });
		for (const wanted of [Math.PI / 2 - 0.03, Math.PI / 2 + 0.03, -Math.PI / 2 + 0.03]) expect(turnTo(view, wanted, middle).axis).toEqual({ angle: Math.PI / 2, offset: 0 });
		expect(turnTo(view, 0.5, middle).axis.angle).toBeCloseTo(0.5);
		for (let v = -30, last = magnet(-30.01, [7, 20]); v < 30; v += 0.01) { const now = magnet(v, [7, 20]); expect(now - last).toBeGreaterThanOrEqual(-1e-9); expect(now - last).toBeLessThan(0.03); last = now; }
	});

	it('turning goes around the middle handle: the axis keeps passing through it', () => {
		const view = { x: 590, y: 410, zoom: 1.5 }, middle = { x: 420, y: 300 };
		for (const wanted of [-1.4, -0.6, 0.02, 0.4, 1.2, 2.5]) { const foot = onAxis(view, turnTo(view, wanted, middle).axis, middle); expect(Math.hypot(foot.x - middle.x, foot.y - middle.y)).toBeLessThan(0.06); }
	});
});
