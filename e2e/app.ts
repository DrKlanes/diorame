// What the tests share: opening the app as a returning visitor, drawing, saving, and reading what was saved.
import { readFile } from 'node:fs/promises';
import { test as base, expect, type Download, type Locator, type Page } from '@playwright/test';

export { expect };

type Point = [x: number, y: number];
type SavedShape = { type: string; zIndex: number; points: unknown[] };
type Dior = {
	projectName: string; totalLayers: number; hiddenLayers: number[]; shapes: SavedShape[]; postProcessing: object; postProcessingEnabled: Record<string, boolean>;
	pointOfInterest: { x: number; y: number; z: number } | null; viewZoomOffset: number; layerGradParams: Record<string, object>;
};

export class App {
	readonly errors: string[] = [];
	readonly canvas: Locator;

	constructor(readonly page: Page) {
		this.canvas = page.locator('canvas').first();
		page.on('pageerror', e => this.errors.push(e.message));
		page.on('dialog', d => void d.accept());
	}

	async open() {
		await this.page.goto('/');
		await expect(this.button('Empezar a dibujar')).toBeVisible();
	}

	async startDrawing() {
		await this.open();
		await this.button('Empezar a dibujar').click();
		await this.canvasInReach();
	}

	/** Until the last dialog has faded out, it is what takes the pointer. */
	async canvasInReach() {
		await expect.poll(() => this.page.evaluate(() => document.elementFromPoint(650, 420)?.tagName)).toBe('CANVAS');
	}

	button(name: string | RegExp) {
		return this.page.getByRole('button', { name, exact: true });
	}

	async stroke(from: Point, to: Point) {
		await this.page.mouse.move(...from);
		await this.page.mouse.down();
		await this.page.mouse.move(...to, { steps: 12 });
		await this.page.mouse.up();
	}

	/**
	 * A stroke by hand, that is not held anywhere. A slow machine may stop in it for longer than the app waits before it turns it into a
	 * shape (QUICKSHAPE_PAUSE_MS, 500): then it is undone, until `isAsBefore`, and made again.
	 */
	async inTime<T>(stroke: () => Promise<T>, isAsBefore: () => Promise<boolean>): Promise<T> {
		await this.page.evaluate(() => {
			const w = window as unknown as { longestPause?: number };
			if (w.longestPause === undefined) {
				let last = 0;
				const hear = (e: PointerEvent) => { const now = performance.now(); if (e.type === 'pointerdown') w.longestPause = 0; else if (e.buttons || e.type === 'pointerup') w.longestPause = Math.max(w.longestPause!, now - last); last = now; };
				for (const type of ['pointerdown', 'pointermove', 'pointerup'] as const) window.addEventListener(type, hear, { capture: true, passive: true });
			}
			w.longestPause = 0;
		});
		for (let tries = 1; ; tries++) {
			const made = await stroke();
			if (tries === 6 || await this.page.evaluate(() => (window as unknown as { longestPause: number }).longestPause) < 450) return made;
			// The hand and the shape are two steps.
			for (let i = 0; i < 2; i++) {
				await this.page.keyboard.press('Control+z');
				await this.page.waitForTimeout(500);
				if (await isAsBefore()) break;
			}
		}
	}

	/** «Guardar» where the browser downloads a copy: the first time it asks for the name. */
	async save(name?: string): Promise<Dior> {
		const download = this.page.waitForEvent('download');
		await this.page.keyboard.press('Control+s');
		if (name) await this.nameIt(name);
		return JSON.parse((await contentOf(await download)).toString('utf8'));
	}

	/** The first save asks for the drawing's name. */
	async nameIt(name: string) {
		const dialog = this.page.getByRole('dialog');
		await dialog.getByRole('textbox').fill(name);
		await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
		await this.canvasInReach();
	}

	async openFile(name: string, content: object) {
		await this.button('Cargar archivo').click();
		const chooser = this.page.waitForEvent('filechooser');
		await this.button('Abrir archivo…').click();
		await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(content)) });
		await this.canvasInReach();
	}

	/** Another tab of the same browser, still blank. */
	async tab(): Promise<App> {
		const page = await this.page.context().newPage();
		await prepare(page);
		return new App(page);
	}

	/** How many different colours the canvas shows, on a coarse grid: 1 on a blank sheet. */
	colours(): Promise<number> {
		return this.canvas.evaluate((canvas: HTMLCanvasElement) => {
			const small = document.createElement('canvas');
			small.width = 200; small.height = 130;
			const ctx = small.getContext('2d')!;
			ctx.drawImage(canvas, 0, 0, small.width, small.height);
			const { data } = ctx.getImageData(0, 0, small.width, small.height);
			const seen = new Set<number>();
			for (let i = 0; i < data.length; i += 4) seen.add((data[i] >> 5) << 6 | (data[i + 1] >> 5) << 3 | data[i + 2] >> 5);
			return seen.size;
		});
	}
}

/** A PNG as a person sees it: how many colours it has, and how rough it is (mean step between neighbouring pixels, 0 to 255). */
export function lookAt(page: Page, png: Buffer): Promise<{ colours: number; roughness: number }> {
	return page.evaluate(async base64 => {
		const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
		const canvas = new OffscreenCanvas(image.width, image.height);
		const ctx = canvas.getContext('2d')!;
		ctx.drawImage(image, 0, 0);
		const { data } = ctx.getImageData(0, 0, image.width, image.height);
		const seen = new Set<number>();
		let steps = 0;
		for (let i = 0; i < data.length; i += 4) {
			seen.add(data[i] << 16 | data[i + 1] << 8 | data[i + 2]);
			if (i >= 4) steps += Math.abs(data[i + 1] - data[i - 3]);
		}
		return { colours: seen.size, roughness: steps / (data.length / 4) };
	}, png.toString('base64'));
}

export async function contentOf(download: Download): Promise<Buffer> {
	return readFile(await download.path());
}

export async function prepare(page: Page) {
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(() => {
		localStorage.setItem('diorame-language', 'es');
		localStorage.setItem('diorame-onboarding-seen', 'true');
		localStorage.setItem('diorame-tour-seen', 'true');
		// Saving by download, as Safari and Firefox do; e2e/save.spec.ts brings the file picker back.
		for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) {
			Reflect.deleteProperty(Window.prototype, picker);
			Reflect.deleteProperty(window, picker);
		}
	});
}

export const test = base.extend<{ app: App }>({
	app: async ({ page }, use) => {
		// No analytics, and none of the welcome's videos: nothing here is about them.
		await prepare(page);
		const app = new App(page);
		await use(app);
		expect(app.errors, 'uncaught errors in the page').toEqual([]);
	},
});
