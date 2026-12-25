// How heavy a .dior each device opens (utils/openLimit.ts). A computer with a touch screen or a pen display is a computer.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openLimitMB, tooBigToOpen } from '../src/utils/openLimit';

const on = (userAgent: string, maxTouchPoints: number, touchFirst: boolean) => {
	vi.stubGlobal('navigator', { userAgent, maxTouchPoints });
	vi.stubGlobal('window', { matchMedia: () => ({ matches: touchFirst }) });
	return openLimitMB();
};
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
afterEach(() => { vi.unstubAllGlobals(); });

describe('the largest file a device opens', () => {
	it('400 MB on a computer, with a touch screen too', () => {
		expect([on(CHROME, 0, false), on(CHROME, 10, false), on(MAC, 0, false)]).toEqual([400, 400, 400]);
		expect([tooBigToOpen(400 * 1024 * 1024), tooBigToOpen(400 * 1024 * 1024 + 1)]).toEqual([false, true]);
	});

	it('150 MB, as before, on an iPad, on Android and on a tablet that says it is a computer', () => {
		expect(on(MAC, 5, false)).toBe(150);
		expect(on('Mozilla/5.0 (Linux; Android 16; Pixel Tablet) Chrome/159.0.0.0 Safari/537.36', 5, true)).toBe(150);
		expect(on('Mozilla/5.0 (X11; Linux x86_64) Chrome/159.0.0.0 Safari/537.36', 5, true)).toBe(150);
		expect(tooBigToOpen(151 * 1024 * 1024)).toBe(true);
	});
});
