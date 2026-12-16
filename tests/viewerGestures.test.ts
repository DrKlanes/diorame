// The diorama viewer's gestures (v3.31.43): on a computer a mouse looks by moving and frames by dragging; a finger keeps
// what Moisés validated on device (v3.31.13–15) — one finger looks —, and so does a mouse beside a touch screen. Runs the real handlers of viewer/viewerGestures.ts on a canvas
// and a page that only record their listeners.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { attachViewerGestures, type GestureHost } from '../src/components/strata/viewer/viewerGestures';

type Ev = { pointerType: string; pointerId?: number; clientX: number; clientY: number; button?: number; buttons?: number; type?: string; target?: unknown; relatedTarget?: unknown };
const RECT = { left: 100, top: 50, width: 400, height: 800 };
const DPR = 2;
const CENTRE = { x: RECT.left + RECT.width / 2, y: RECT.top + RECT.height / 2 };

function setup(mouseLooks = true) {
	const onCanvas = new Map<string, (e: Ev) => void>(), onPage = new Map<string, (e: Ev) => void>();
	vi.stubGlobal('window', {
		addEventListener: (type: string, f: (e: Ev) => void) => { onPage.set(type, f); },
		removeEventListener: (type: string) => { onPage.delete(type); },
		setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
		clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
		// A frame every 16 ms of the faked clock.
		requestAnimationFrame: (f: () => void) => setTimeout(f, 16),
		cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
	});
	const canvas = {
		width: RECT.width * DPR, height: RECT.height * DPR, clientWidth: RECT.width, clientHeight: RECT.height,
		getBoundingClientRect: () => RECT, setPointerCapture: () => {},
		addEventListener: (type: string, f: (e: Ev) => void) => { onCanvas.set(type, f); },
		removeEventListener: (type: string) => { onCanvas.delete(type); },
	} as unknown as HTMLCanvasElement;
	let view = { zoom: 1, x: 0, y: 0 };
	const log = { settles: 0, taps: 0 };
	const host: GestureHost = {
		view: () => view,
		setView: (zoom, x, y) => { view = { zoom, x, y }; },
		settle: () => { log.settles++; },
		drag: { x: 0, y: 0 }, reach: 2, mouseLooks, maxZoom: 4, minZoom: () => 0.5,
		onTap: () => { log.taps++; },
	};
	const detach = attachViewerGestures(canvas, host);
	const at = (pointerType: string, x: number, y: number, more: Partial<Ev> = {}): Ev => ({ pointerType, pointerId: 1, clientX: x, clientY: y, button: 0, buttons: 0, target: canvas, ...more });
	return {
		host, log, detach, onPage, view: () => view,
		leave: (e: Ev) => onPage.get('pointerout')!(e),
		/** Long enough for the eye to get where the pointer says. */
		glide: () => { vi.advanceTimersByTime(2000); },
		down: (e: Ev) => onCanvas.get('pointerdown')!(e),
		move: (e: Ev) => onCanvas.get('pointermove')!(e),
		up: (e: Ev) => onCanvas.get('pointerup')!({ type: 'pointerup', ...e }),
		hover: (e: Ev) => onPage.get('pointermove')!(e),
		at,
	};
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('viewer gestures · mouse', () => {
	it('looks by moving, with no button down: the near layers lean towards the pointer, the canvas edge is the furthest', () => {
		vi.useFakeTimers();
		const g = setup();
		g.hover(g.at('mouse', RECT.left + RECT.width, CENTRE.y));
		g.glide();
		expect(g.host.drag).toEqual({ x: -2, y: -0 });
		g.hover(g.at('mouse', RECT.left + RECT.width * 0.75, RECT.top + RECT.height * 0.25));
		g.glide();
		expect(g.host.drag.x).toBeCloseTo(-1);
		expect(g.host.drag.y).toBeCloseTo(1);
		g.hover(g.at('mouse', RECT.left, RECT.top + RECT.height));
		g.glide();
		expect(g.host.drag).toEqual({ x: 2, y: -2 });
	});

	it('glides there: part of the way after a frame, all of it soon after', () => {
		vi.useFakeTimers();
		const g = setup();
		g.hover(g.at('mouse', RECT.left, CENTRE.y));
		expect(g.host.drag.x).toBe(0);
		vi.advanceTimersByTime(16);
		expect(g.host.drag.x).toBeGreaterThan(0.1);
		expect(g.host.drag.x).toBeLessThan(1);
		g.glide();
		expect(g.host.drag.x).toBe(2);
	});

	it('goes back to rest over a control, off the canvas and when the pointer leaves the page', () => {
		vi.useFakeTimers();
		const g = setup();
		const tilted = () => { g.hover(g.at('mouse', RECT.left, RECT.top)); g.glide(); expect(g.host.drag).toEqual({ x: 2, y: 2 }); };
		tilted();
		g.hover(g.at('mouse', RECT.left + 20, RECT.top + 20, { target: { a: 'button over the canvas' } }));
		g.glide();
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
		tilted();
		g.hover(g.at('mouse', 5, 700, { target: { a: 'the surround' } }));
		g.glide();
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
		tilted();
		g.leave(g.at('mouse', -1, 300, { relatedTarget: null }));
		g.glide();
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
	});

	it('does not look while a button is down, and a finger on the page is not a mouse', () => {
		vi.useFakeTimers();
		const g = setup();
		g.hover(g.at('mouse', RECT.left, RECT.top, { buttons: 1 }));
		g.hover(g.at('touch', RECT.left, RECT.top));
		g.hover(g.at('pen', RECT.left, RECT.top));
		g.glide();
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
	});

	it('frames by dragging: the framing follows the pointer from where the drag starts, and the eye stays', () => {
		const g = setup();
		g.down(g.at('mouse', 300, 450, { buttons: 1 }));
		g.move(g.at('mouse', 305, 450, { buttons: 1 }));
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		g.move(g.at('mouse', 340, 450, { buttons: 1 }));
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		g.move(g.at('mouse', 360, 440, { buttons: 1 }));
		expect(g.view()).toEqual({ zoom: 1, x: 20 * DPR, y: -10 * DPR });
		g.up(g.at('mouse', 360, 440));
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
		expect(g.log).toEqual({ settles: 1, taps: 0 });
	});

	it('a click frames nothing and bakes nothing: it is the tap that shows and hides the controls', () => {
		vi.useFakeTimers();
		const g = setup();
		// The faked clock starts at 0: without this the first click would read as the second of a double one.
		vi.advanceTimersByTime(1000);
		g.down(g.at('mouse', 300, 450, { buttons: 1 }));
		g.move(g.at('mouse', 303, 452, { buttons: 1 }));
		g.up(g.at('mouse', 303, 452));
		vi.advanceTimersByTime(400);
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		expect(g.log).toEqual({ settles: 0, taps: 1 });
	});

	it('a drag whose button went up unseen (another window took the pointer) ends at the next move', () => {
		const g = setup();
		g.down(g.at('mouse', 300, 450, { buttons: 1 }));
		g.move(g.at('mouse', 340, 450, { buttons: 1 }));
		g.move(g.at('mouse', 360, 450, { buttons: 1 }));
		expect(g.view().x).toBe(20 * DPR);
		g.move(g.at('mouse', 500, 450));
		g.move(g.at('mouse', 600, 450));
		expect(g.view().x).toBe(20 * DPR);
		expect(g.log).toEqual({ settles: 1, taps: 0 });
	});

	it('only the main button drags', () => {
		const g = setup();
		g.down(g.at('mouse', 300, 450, { button: 2, buttons: 2 }));
		g.move(g.at('mouse', 400, 450, { buttons: 2 }));
		g.up(g.at('mouse', 400, 450));
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		expect(g.log).toEqual({ settles: 0, taps: 0 });
	});

	it('stops listening to the page when the viewer goes', () => {
		const g = setup();
		expect(g.onPage.has('pointermove')).toBe(true);
		g.detach();
		expect(g.onPage.has('pointermove')).toBe(false);
	});
});

describe('viewer gestures · finger (as validated on device)', () => {
	it('one finger looks: the eye moves against the finger, by the short side, and the framing stays', () => {
		const g = setup();
		g.down(g.at('touch', 300, 450));
		g.move(g.at('touch', 380, 418));
		// 0.4 × the short side (400) = 160 px for one unit of the eye
		expect(g.host.drag.x).toBeCloseTo(-0.5);
		expect(g.host.drag.y).toBeCloseTo(0.2);
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		g.up(g.at('touch', 380, 418));
		expect(g.log).toEqual({ settles: 0, taps: 0 });
	});

	it('a finger takes the eye from a mouse that was still gliding', () => {
		vi.useFakeTimers();
		const g = setup();
		g.hover(g.at('mouse', RECT.left, CENTRE.y));
		vi.advanceTimersByTime(16);
		const from = g.host.drag.x;
		g.down(g.at('touch', 300, 450, { pointerId: 2 }));
		g.move(g.at('touch', 220, 450, { pointerId: 2 }));
		g.glide();
		expect(g.host.drag.x).toBeCloseTo(from + 0.5);
	});

	it('a pen looks like a finger', () => {
		const g = setup();
		g.down(g.at('pen', 300, 450));
		g.move(g.at('pen', 220, 450));
		expect(g.host.drag.x).toBeCloseTo(0.5);
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
	});
});

describe('viewer gestures · a mouse beside a touch screen (iPad with a trackpad, touch laptop)', () => {
	it('is one more finger, as before v3.31.43: it drags the eye and moving it alone does nothing', () => {
		vi.useFakeTimers();
		const g = setup(false);
		g.hover(g.at('mouse', RECT.left, RECT.top));
		g.leave(g.at('mouse', -1, 300, { relatedTarget: null }));
		g.glide();
		expect(g.host.drag).toEqual({ x: 0, y: 0 });
		g.down(g.at('mouse', 300, 450, { buttons: 1 }));
		g.move(g.at('mouse', 380, 418, { buttons: 1 }));
		expect(g.host.drag.x).toBeCloseTo(-0.5);
		expect(g.host.drag.y).toBeCloseTo(0.2);
		expect(g.view()).toEqual({ zoom: 1, x: 0, y: 0 });
		g.up(g.at('mouse', 380, 418));
		expect(g.log).toEqual({ settles: 0, taps: 0 });
	});
});
