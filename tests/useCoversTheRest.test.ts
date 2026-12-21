// A screen laid over the app (hooks/useCoversTheRest.ts, v3.31.60): its siblings go inert while it is up, and the focus
// goes back to what opened it only when it was closed with the keyboard. The real hook, with React's effect run by hand
// on elements that only keep what the hook touches.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let effect: (() => void | (() => void)) | null = null;
vi.mock('react', () => ({ useEffect: (f: () => void | (() => void)) => { effect = f; } }));
const { useCoversTheRest } = await import('../src/hooks/useCoversTheRest');

class El {
	attrs = new Set<string>(); focused = 0; isConnected = true;
	parentElement: { children: El[] } | null = null;
	hasAttribute(n: string) { return this.attrs.has(n); }
	setAttribute(n: string) { this.attrs.add(n); }
	removeAttribute(n: string) { this.attrs.delete(n); }
	focus() { this.focused++; }
}
let on: Map<string, () => void>;
const page = (siblings: number) => {
	const me = new El(), rest = Array.from({ length: siblings }, () => new El()), opener = new El();
	const parent = { children: [...rest, me] };
	for (const el of parent.children) el.parentElement = parent;
	vi.stubGlobal('document', { activeElement: opener });
	return { me, rest, opener };
};
/** Puts the screen up; what it returns takes it down. */
const cover = (me: El): (() => void) => {
	useCoversTheRest({ current: me as unknown as HTMLElement });
	return effect!() as () => void;
};

beforeEach(() => {
	on = new Map();
	effect = null;
	vi.stubGlobal('HTMLElement', El);
	vi.stubGlobal('window', { addEventListener: (t: string, f: () => void) => { on.set(t, f); }, removeEventListener: (t: string) => { on.delete(t); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('a screen that covers the rest of the app', () => {
	it('makes its siblings inert, takes the focus, and gives them back as they were', () => {
		const { me, rest } = page(3);
		rest[1].setAttribute('inert');
		const uncover = cover(me);
		expect(rest.every(el => el.hasAttribute('inert'))).toBe(true);
		expect(me.hasAttribute('inert')).toBe(false);
		expect(me.focused).toBe(1);
		uncover();
		// What already was inert is left alone.
		expect(rest.map(el => el.hasAttribute('inert'))).toEqual([false, true, false]);
		expect(on.size).toBe(0);
	});

	it('closed with the keyboard, the focus goes back to what opened it', () => {
		const { me, opener } = page(2);
		const uncover = cover(me);
		on.get('pointerdown')!(); on.get('keydown')!();
		uncover();
		expect(opener.focused).toBe(1);
	});

	it('closed with a pointer, or with nothing pressed, the focus stays where it is', () => {
		for (const last of ['pointerdown', null] as const) {
			const { me, opener } = page(2);
			const uncover = cover(me);
			if (last) { on.get('keydown')!(); on.get(last)!(); }
			uncover();
			expect(opener.focused).toBe(0);
		}
	});

	it('does not send the focus to an opener that is no longer on the page', () => {
		const { me, opener } = page(2);
		const uncover = cover(me);
		opener.isConnected = false;
		on.get('keydown')!();
		uncover();
		expect(opener.focused).toBe(0);
	});

	it('alone on its page (the viewer\'s own) it touches nothing: no focus taken, none given back', () => {
		const { me, opener } = page(0);
		const uncover = cover(me);
		expect(me.focused).toBe(0);
		on.get('keydown')!();
		uncover();
		expect(opener.focused).toBe(0);
	});

	it('not on the page yet, it does nothing at all', () => {
		const me = new El();
		vi.stubGlobal('document', { activeElement: null });
		useCoversTheRest({ current: me as unknown as HTMLElement });
		expect(effect!()).toBeUndefined();
		expect(on.size).toBe(0);
	});
});
