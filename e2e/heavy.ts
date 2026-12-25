// What the specs about the safety copy of a heavy drawing share (src/utils/autosave.ts): one that goes in blocks, what is kept
// of it in the browser, and the two browsers. WebKit only where it is installed: the CI has Chromium alone.
import { existsSync } from 'node:fs';
import type { Browser, BrowserContext, BrowserContextOptions } from '@playwright/test';
import { test as base, expect, App, prepare } from './app';

export type Shape = { id: string; zIndex: number; points: unknown[] };
export type Kept = { shapes: Shape[]; blocks: number };
export const ENGINES = ['chromium', 'webkit'] as const;

export const test = base.extend<{ engine: typeof ENGINES[number]; browserOf: Browser; options: BrowserContextOptions }>({
	engine: ['chromium', { option: true }],
	browserOf: async ({ playwright, engine }, use) => {
		test.skip(!existsSync(playwright[engine].executablePath()), `${engine} is not installed`);
		const browser = await playwright[engine].launch();
		await use(browser);
		await browser.close();
	},
	options: async ({ contextOptions, baseURL }, use) => { await use({ ...contextOptions, baseURL, locale: 'es-ES', viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' }); },
});
export { expect };

/** `n` filled strokes of 900 points: with 12 of them, a block. */
export const drawing = (n: number, points = 900) => ({
	projectName: 'pesado', totalLayers: 3,
	shapes: Array.from({ length: n }, (_, i) => ({
		id: `s${i}`, type: 'stroke', color: '#E5493A', zIndex: -150 * (i % 3), brushMode: 'uniform', brushThickness: 20,
		points: Array.from({ length: points }, (_, k) => { const a = 2 * Math.PI * k / points; return { x: (i % 8) * 60 - 200 + 25 * Math.cos(a), y: Math.floor(i / 8) * 60 - 150 + 25 * Math.sin(a) }; }),
	})),
});

/** Every copy there is, read as utils/copyStore.ts says they are kept, from a page without the app. */
export async function copies(context: BrowserContext): Promise<Kept[]> {
	const page = await context.newPage();
	await page.goto('/favicon.png');
	const found = await page.evaluate(() => new Promise<{ keys: string[]; values: unknown[] }>((resolve, reject) => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const store = request.result.transaction('keyval').objectStore('keyval'), keys = store.getAllKeys(), values = store.getAll();
			store.transaction.oncomplete = () => { request.result.close(); resolve({ keys: keys.result.map(String), values: values.result }); };
		};
		request.onerror = () => reject(request.error);
	}));
	await page.close();
	const all = new Map(found.keys.map((key, i) => [key, found.values[i]]));
	return found.keys.filter(key => /^diorame-(copy|heavy):/.test(key)).map(record => {
		expect(all.has(record.replace(/:/, '-info:')), 'it is in the list').toBe(true);
		const { shapes, blocks = [] } = all.get(record) as { shapes: Shape[]; blocks?: string[] };
		for (const key of blocks) expect(all.has(key), `block ${key}`).toBe(true);
		return { shapes: [...blocks.flatMap(key => all.get(key) as Shape[]), ...shapes], blocks: blocks.length };
	});
}
/** The only one there is, in one way or the other. */
export async function kept(context: BrowserContext): Promise<Kept> {
	const all = await copies(context);
	expect(all).toHaveLength(1);
	return all[0];
}

/** Until the browser has let go of the copies of the pages just closed: on a busy computer it takes longer than the 1 s the app
 *  waits for them (PATIENCE_MS), and it would leave the drawing for the next visit. */
export async function letGo(context: BrowserContext): Promise<void> {
	const page = await context.newPage();
	await page.goto('/favicon.png');
	await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).held!.length)).toBe(0);
	await page.close();
}

export async function openIn(context: BrowserContext): Promise<App> {
	const page = await context.newPage();
	page.setDefaultTimeout(30_000);
	await prepare(page);
	return new App(page);
}
/** With the drawing the last session left. */
export async function recover(app: App): Promise<void> {
	await app.open();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
}
