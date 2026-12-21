// A device that turns with the diorama viewer open (v3.31.60): the real engine (viewer/viewerEngine.ts), real gestures
// and real framing maths, on a canvas with no pixels and a bake that takes 100 ms and only says how big the ink is.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiorProject } from '../src/components/strata/canvas/diorRender';

const INK = { w: 2000, h: 1500 };
// A device short of canvas memory: which bakes it refuses, and every one it was asked for.
type Asked = { width: number; height: number; budget: number; whole: boolean };
const device = { refuses: (_: Asked): boolean => false, asked: [] as Asked[] };
vi.mock('../src/components/strata/canvas/diorRender', () => ({ stateOf: () => ({}) }));
vi.mock('../src/components/strata/viewer/drawViewerFrame', () => ({ drawViewerFrame: () => {} }));
vi.mock('../src/components/strata/viewer/viewerFxDraw', () => ({ createViewerFxRuntime: () => ({ due: () => false, frame: () => null, grunge: () => {}, dispose: () => {} }) }));
vi.mock('../src/components/strata/viewer/bakeLayers', () => ({
	refocus: (s: unknown) => s, releaseScene: () => {},
	bakeScene: (_: unknown, o: Asked) => new Promise((resolve, reject) => setTimeout(() => {
		device.asked.push(o);
		if (device.refuses(o)) reject(new Error('no canvas')); else resolve({
			inkW: INK.w, inkH: INK.h, coverFit: Math.max(o.width / INK.w, o.height / INK.h), layers: [], background: '#fff', focalLength: 1,
		});
	}, 100)),
}));
const { createViewerEngine, VIEWER_DEFAULTS } = await import('../src/components/strata/viewer/viewerEngine');

const UP = { w: 400, h: 800 }, WIDE = { w: 800, h: 400 };
const OPENS = { up: { zoom: 2, x: 0.6, y: 0.6 }, wide: { zoom: 3, x: 0.4, y: 0.5 } };

async function open() {
	const on = new Map<string, (e: unknown) => void>(), page = new Map<string, () => void>();
	vi.stubGlobal('window', {
		devicePixelRatio: 1, addEventListener: (t: string, f: () => void) => { page.set(t, f); }, removeEventListener: () => {},
		setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: number) => clearTimeout(id),
		requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
	});
	vi.stubGlobal('requestAnimationFrame', () => 0);
	vi.stubGlobal('cancelAnimationFrame', () => {});
	vi.stubGlobal('document', { createElement: () => ({}) });
	const canvas = {
		width: 0, height: 0, clientWidth: UP.w, clientHeight: UP.h, getContext: () => ({}), setPointerCapture: () => {}, removeEventListener: () => {},
		getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; },
		addEventListener: (t: string, f: (e: unknown) => void) => { on.set(t, f); },
	};
	let framed = false;
	const errors: string[] = [];
	const tilt = { reading: { eyeX: 0, eyeY: 0, screenAngle: 0 }, recentre: () => {} };
	const engine = createViewerEngine(canvas as unknown as HTMLCanvasElement, tilt as never, VIEWER_DEFAULTS, { onFramed: f => { framed = f; }, onError: e => { errors.push(e); } });
	engine.load({} as DiorProject, null, null, screen => (screen < 1 ? OPENS.up : OPENS.wide));
	const rest = () => vi.advanceTimersByTimeAsync(2000);
	await rest();
	const finger = (type: string, id: number, x: number, y: number) => on.get(type)!({ type, pointerType: 'touch', pointerId: id, clientX: x, clientY: y, button: 0, buttons: 1 });
	return {
		engine, rest, finger, framed: () => framed, errors, size: () => ({ w: canvas.width, h: canvas.height }),
		turn: (to: typeof UP) => { canvas.clientWidth = to.w; canvas.clientHeight = to.h; page.get('resize')!(); },
		/** Into the bake of a turn: past the wait for the size to settle, before the bake lands. */
		midBake: () => vi.advanceTimersByTimeAsync(300),
		zoom: (by: number, x = 100, y = 100) => on.get('wheel')!({ preventDefault: () => {}, clientX: x, clientY: y, deltaY: -Math.log(by) / 0.0015 }),
	};
}
const close = (a: { zoom: number; x: number; y: number }, b: typeof a) => { for (const k of ['zoom', 'x', 'y'] as const) expect(a[k]).toBeCloseTo(b[k], 6); };

beforeEach(() => { vi.useFakeTimers(); device.refuses = () => false; device.asked = []; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('turning the device with the viewer open', () => {
	it('a framing nobody touched becomes the opening for the new shape', async () => {
		const v = await open();
		close(v.engine.framing, OPENS.up);
		v.turn(WIDE); await v.rest();
		close(v.engine.framing, OPENS.wide); expect(v.framed()).toBe(false);
		v.turn(UP); await v.rest();
		close(v.engine.framing, OPENS.up);
	});

	it('one framed by hand keeps its centre, still counts as framed, and is the same on turning back', async () => {
		const v = await open();
		v.zoom(1.3); await v.rest();
		const mine = { ...v.engine.framing };
		v.turn(WIDE); await v.rest();
		expect(v.framed()).toBe(true);
		expect(v.engine.framing.x).toBeCloseTo(mine.x, 6); expect(v.engine.framing.y).toBeCloseTo(mine.y, 6);
		expect(v.engine.framing.zoom).not.toBeCloseTo(OPENS.wide.zoom, 1);
		v.turn(UP); await v.rest();
		close(v.engine.framing, mine);
	});

	it('one at the limit of the fingers, that does not fit the other shape, comes back whole too', async () => {
		for (const by of [0.05, 20]) {
			const v = await open();
			v.zoom(by); await v.rest();
			const mine = { ...v.engine.framing };
			v.turn(WIDE); await v.rest(); v.turn(UP); await v.rest(); v.turn(WIDE); await v.rest(); v.turn(UP); await v.rest();
			close(v.engine.framing, mine);
		}
	});

	it('what is framed while the turn bakes is kept: a zoom, and «Reset framing»', async () => {
		const v = await open();
		v.turn(WIDE); await v.midBake();
		v.zoom(1.4);
		const centre = { ...v.engine.framing };
		await v.rest();
		expect(v.framed()).toBe(true);
		expect(v.engine.framing.x).toBeCloseTo(centre.x, 1);
		v.turn(UP); await v.midBake();
		v.engine.resetFraming(); await v.rest();
		expect(v.framed()).toBe(false); close(v.engine.framing, OPENS.up);
	});

	it('two fingers held still across the turn: nothing jumps when they move', async () => {
		const v = await open();
		v.finger('pointerdown', 1, 150, 200); v.finger('pointerdown', 2, 250, 200);
		v.turn(WIDE); await v.rest();
		const before = { ...v.engine.view };
		v.finger('pointermove', 2, 251, 200);
		expect(Math.abs(v.engine.view.zoom / before.zoom - 1)).toBeLessThan(0.02);
		expect(Math.hypot(v.engine.view.x - before.x, v.engine.view.y - before.y)).toBeLessThan(15);
	});
});

describe('a bake the device refuses (v3.31.64)', () => {
	const MB = 1048576;

	it('on a turn it is tried again with half the bytes, and the picture lands in the new shape without a word', async () => {
		const v = await open();
		device.asked = []; device.refuses = o => !o.whole && o.budget > 80 * MB;
		v.turn(WIDE); await v.rest();
		expect(device.asked.filter(o => !o.whole).map(o => o.budget / MB)).toEqual([160, 80]);
		expect(v.size()).toEqual(WIDE); close(v.engine.framing, OPENS.wide);
		expect(v.errors).toEqual([]);
	});

	it('refused down to the least, the turn keeps the picture there was and does not say the drawing could not be opened; the next turn tries again', async () => {
		const v = await open();
		device.asked = []; device.refuses = () => true;
		v.turn(WIDE); await v.rest();
		expect(device.asked.map(o => o.budget / MB)).toEqual([160, 80, 40]);
		expect(v.size()).toEqual(UP); expect(v.errors).toEqual([]);
		device.refuses = () => false;
		v.turn(UP); await v.rest(); v.turn(WIDE); await v.rest();
		expect(v.size()).toEqual(WIDE); close(v.engine.framing, OPENS.wide);
	});

	it('only the bake of the whole scene refused: the sharp one is on screen and nothing is said', async () => {
		const v = await open();
		device.refuses = o => o.whole;
		v.turn(WIDE); await v.rest();
		expect(v.size()).toEqual(WIDE); expect(v.errors).toEqual([]);
	});

	it('a drawing that never got on screen does say so, once, after the same tries', async () => {
		device.refuses = () => true;
		const v = await open();
		expect(device.asked.map(o => o.budget / MB)).toEqual([160, 80, 40]);
		expect(v.errors).toEqual(['no canvas']);
	});
});
