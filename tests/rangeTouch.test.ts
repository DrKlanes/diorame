// v3.32.8: a finger or the Pencil anywhere on a slider moves it (utils/rangeTouch.ts); Safari on iPad only answers the handle.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installRangeTouch, valueAt } from '../src/utils/rangeTouch';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import type { AppState, Shape } from '../src/types/strataTypes';

const box = { left: 100, width: 74 };   // DiMiniSlider at 60 px: 7 px more at each end
describe('the value under a point of the slider', () => {
	const at = (x: number, min: number, max: number, step: number) => valueAt(x, box, 14, { min, max, step });
	it('the ends of the drawn track are the ends of the range, and past them it stays there', () => {
		expect(at(107, 0, 2, 0.05)).toBe(0);
		expect(at(167, 0, 2, 0.05)).toBe(2);
		expect(at(0, 24, 300, 1)).toBe(24);
		expect(at(999, 24, 300, 1)).toBe(300);
	});
	it('in between, on a step', () => {
		expect(at(137, 0, 2, 0.05)).toBe(1);
		expect(at(137, -5000, 2000, 10)).toBe(-1500);
		expect(at(138, 0, 1, 0.05)).toBe(0.5);
	});
	it('a range that is not a whole number of steps stops at the last one, and one with no room does not break', () => {
		expect(at(999, 0, 10, 4)).toBe(8);
		expect(valueAt(5, { left: 0, width: 10 }, 14, { min: 1, max: 3, step: 1 })).toBe(1);
	});
});

class Range {
	type = 'range'; disabled = false; min = '0'; max = '100'; step = '1'; sent: string[] = [];
	#v = '50';
	get value() { return this.#v; } set value(v: string) { this.#v = v; }
	getBoundingClientRect = () => ({ left: 0, width: 116 });   // 16 px of handle, 100 of travel
	dispatchEvent(e: Event) { this.sent.push(`${e.type} ${this.value}`); return true; }
	addEventListener() {} removeEventListener() {}
}
describe('a touch on a slider', () => {
	let on: Record<string, (e: unknown) => void>, el: Range;
	const send = (type: string, x: number, y = 0, more = {}) => on[type]({ target: el, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, ...more });
	/** Whether an event of the browser's own gets past the listener to the slider's handlers. */
	const heard = (type: string) => { let through = true; on[type]({ target: el, isTrusted: true, stopImmediatePropagation: () => { through = false; } }); return through; };
	const browserMoves = (to: string) => { el.value = to; expect(heard('input')).toBe(false); };
	beforeEach(() => {
		on = {}; el = new Range();
		vi.stubGlobal('HTMLInputElement', Range);
		vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
		installRangeTouch({ addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; } } as unknown as Document);
	});
	afterEach(() => { vi.unstubAllGlobals(); });

	it('a tap on the track goes there, and closes as a gesture does', () => {
		send('pointerdown', 28); expect(el.sent).toEqual([]);
		send('pointerup', 28);
		expect(el.sent).toEqual(['input 20', 'change 20']);
	});
	it('a sideways drag follows the finger, with one end', () => {
		send('pointerdown', 28); send('pointermove', 48); send('pointermove', 68); send('pointerup', 68);
		expect(el.sent).toEqual(['input 40', 'input 60', 'change 60']);
	});
	it('the Pencil too; the mouse stays the browser\'s', () => {
		send('pointerdown', 28, 0, { pointerType: 'pen' }); send('pointerup', 28, 0, { pointerType: 'pen' });
		expect(el.value).toBe('20');
		send('pointerdown', 88, 0, { pointerType: 'mouse' }); send('pointerup', 88, 0, { pointerType: 'mouse' });
		expect(el.value).toBe('20');
	});
	it('scrolling the panel with the finger on a slider changes nothing', () => {
		send('pointerdown', 28); send('pointermove', 30, 20); send('pointercancel', 30, 40);
		send('pointerdown', 28); send('pointermove', 30, 40); send('pointerup', 30, 40);
		expect(el.sent).toEqual([]);
	});
	it('and if the browser had moved it when the finger landed, it goes back', () => {
		send('pointerdown', 28); browserMoves('20'); send('pointercancel', 30, 40);
		expect(el.value).toBe('50');
		send('pointerdown', 28); browserMoves('20'); send('pointermove', 30, 40); send('pointerup', 30, 40);
		expect(el.value).toBe('50');
		expect(el.sent).toEqual([]);
	});
	it('what the browser moved by itself is still told once, when it was a tap or a drag', () => {
		send('pointerdown', 28); browserMoves('20'); send('pointerup', 28);
		expect(el.sent).toEqual(['input 20', 'change 20']);
		el.sent = [];
		send('pointerdown', 68); browserMoves('60'); send('pointermove', 78); browserMoves('70'); send('pointerup', 78);
		expect(el.sent).toEqual(['input 70', 'change 70']);
	});
	it('the palm resting while the Pencil drags does not end the drag', () => {
		const pen = { pointerType: 'pen', isPrimary: true };
		send('pointerdown', 28, 0, pen); send('pointermove', 48, 0, pen);
		send('pointerdown', 98, 0, { pointerId: 2, isPrimary: true });
		send('pointermove', 68, 0, pen); send('pointerup', 68, 0, pen);
		expect(el.sent).toEqual(['input 40', 'input 60', 'change 60']);
	});
	it('a slider that shifts under the finger halfway does not jump', () => {
		send('pointerdown', 28); send('pointermove', 48);
		el.getBoundingClientRect = () => ({ left: 30, width: 116 });
		send('pointermove', 50); send('pointerup', 50);
		expect(el.sent.at(-1)).toBe('change 42');
	});
	it('a slider that keeps itself within bounds is told of the move before its end, never by it', () => {
		// «Mixto»: React puts the handle back; a `change` on another value than React's would be one more scale (v3.32.8).
		const tell = el.dispatchEvent.bind(el);
		el.dispatchEvent = e => { const r = tell(e); if (e.type === 'input') el.value = '35'; return r; };
		send('pointerdown', 58); send('pointermove', 42); send('pointerup', 42);
		expect(el.sent.at(-1)).toBe('change 35');
		expect(el.sent.slice(0, -1).every(s => s === 'input 34')).toBe(true);
	});
	it('with no finger on it, the browser\'s own events go through (mouse, keyboard)', () => {
		expect(heard('input')).toBe(true);
		send('pointerdown', 28); expect(heard('input')).toBe(false); expect(heard('change')).toBe(false);
		send('pointercancel', 28); expect(heard('change')).toBe(true);
	});
	it('scrolling over the thickness of a layer of several leaves each stroke its own, and no preview open', () => {
		const stroke = (id: string, width: number) => ({ id, zIndex: 0, type: 'path', width, lineMode: 'uniform', points: [], spine: [{ x: 0, y: 0 }, { x: 90, y: 0 }] }) as unknown as Shape;
		let state: AppState = { ...initialState, shapes: [stroke('a', 6), stroke('b', 24)] };
		const before = state;
		const landsAndScrolls = () => {
			send('pointerdown', 28); el.value = '20';
			if (heard('input')) state = appReducer(state, { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 6 });
			send('pointercancel', 30, 40);
			for (const s of el.sent) state = appReducer(state, s.startsWith('input') ? { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 12 } : { type: 'COMMIT_BRUSH_THICKNESS' });
		};
		landsAndScrolls();
		expect(state).toBe(before);
	});
	it('a second finger does not take it over, and a disabled slider does not answer', () => {
		send('pointerdown', 28); send('pointerdown', 98, 0, { pointerId: 2 }); send('pointerup', 98, 0, { pointerId: 2 });
		expect(el.sent).toEqual([]);
		send('pointerdown', 28, 0, { pointerId: 3, isPrimary: true }); expect(heard('input')).toBe(false);   // the first never ended
		send('pointerup', 28, 0, { pointerId: 3 }); expect(el.sent).toEqual(['input 20', 'change 20']);
		el.sent = []; el.disabled = true;
		send('pointerdown', 98); send('pointerup', 98);
		expect(el.sent).toEqual([]);
	});
});
