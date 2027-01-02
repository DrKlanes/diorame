// Which interface a browser gets (src/utils/newInterface.ts): the new one unless it asked for the one before, which is remembered.
import { afterEach, describe, expect, it, vi } from 'vitest';

/** The app opened at `search` in a browser that remembers `kept`. */
async function open(search: string, kept: Record<string, string>, blocked = false): Promise<boolean> {
	const no = () => { throw new Error('blocked'); };
	vi.stubGlobal('window', { location: { search }, localStorage: blocked ? { getItem: no, setItem: no } : { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => { kept[key] = value; } } });
	vi.resetModules();
	return (await import('../src/utils/newInterface')).NEW_INTERFACE;
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('the interface a browser gets', () => {
	it('is the new one, for who has never chosen and for who had it turned on', async () => {
		expect(await open('', {})).toBe(true);
		expect(await open('', { 'diorame-interfaz': 'nueva' })).toBe(true);
		expect(await open('?ver=london', {})).toBe(true);
	});

	it('is the one before with ?interfaz=actual, also once the address no longer says it, until ?interfaz=nueva', async () => {
		const kept = { 'diorame-interfaz': 'nueva' };
		expect(await open('?interfaz=actual', kept)).toBe(false);
		expect(await open('', kept)).toBe(false);
		expect(await open('?interfaz=otra', kept)).toBe(false);
		expect(await open('?interfaz=nueva', kept)).toBe(true);
		expect(await open('', kept)).toBe(true);
	});

	it('with nowhere to remember it, the address decides', async () => {
		expect(await open('', {}, true)).toBe(true);
		expect(await open('?interfaz=actual', {}, true)).toBe(false);
	});

	it('outside a page (a worker, these tests) there is none to choose: off', async () => {
		vi.resetModules();
		expect((await import('../src/utils/newInterface')).NEW_INTERFACE).toBe(false);
	});
});
