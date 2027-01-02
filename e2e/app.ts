// What the tests share: opening the app as a returning visitor, drawing, saving, and reading what was saved.
import { readFile } from 'node:fs/promises';
import { test as base, expect, type Download, type FileChooser, type Locator, type Page } from '@playwright/test';

export { expect };

/** The canvas as it is seen when the next press is let go, before the app hears of it. Taken there and then: a copy asked for from here takes
 *  so long on a slow machine that the pen is held still for half a second, and that makes a shape of the stroke. */
export async function atRelease(page: Page): Promise<() => Promise<string>> {
	const seen = await page.evaluateHandle(() => {
		const copy = document.createElement('canvas');
		window.addEventListener('pointerup', () => { const c = document.querySelector('canvas')!; copy.width = c.width; copy.height = c.height; copy.getContext('2d')!.drawImage(c, 0, 0); }, { capture: true, once: true });
		return copy;
	});
	return () => seen.evaluate(copy => copy.toDataURL());
}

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
	async canvasInReach(x = 650, y = 420) {
		await expect.poll(() => this.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [x, y])).toBe('CANVAS');
	}

	button(name: string | RegExp) {
		return this.page.getByRole('button', { name, exact: true });
	}

	/** The example, from the welcome. */
	async example() {
		await this.button('Escena de ejemplo').click();
		await expect(this.button('Escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	}

	/** What the chosen tool offers, around its head: out while the pointer is on it. */
	async options() {
		await this.page.locator('.nu-tool[aria-pressed=true]').hover();
		await expect(this.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	}

	/** The line of the Pincel: each press of its button is the next one. */
	async lineMode(name: string) {
		if (await this.button('Pincel').getAttribute('aria-pressed') !== 'true') await this.button('Pincel').click();
		await this.options();
		const line = this.page.locator('[data-option=line]');
		for (let i = 0; i < 4 && await line.getAttribute('aria-label') !== `Modo de trazo: ${name}`; i++) await line.click();
		await expect(line).toHaveAttribute('aria-label', `Modo de trazo: ${name}`);
	}

	/** Which layer it is on, and how many there are. */
	async onLayer(n: number, of: number) {
		await expect(this.page.locator('.nu-sheet')).toHaveCount(of);
		await expect(this.button(new RegExp(`^Ir a capa ${n}(,|$)`))).toHaveAttribute('aria-pressed', 'true');
	}

	/** The sheet of «Formato». */
	async format(name: '4:5' | '16:9' | 'free') {
		await this.page.locator('.nu-piece [data-key=format]').click();
		await this.page.locator(`.nu-piece [data-key="${name}"]`).click();
		await this.page.keyboard.press('Escape');
	}

	/** «Llevar a…», open on one of its places. */
	async takeTo(place: 'capture' | 'svg' | 'timelapse' | 'video' | 'diorama') {
		await this.page.locator('.nu-piece [data-key=export]').click();
		await this.page.locator(`[data-to=${place}]`).click();
	}

	/** Its button, that writes the file. */
	get write() {
		return this.page.locator('.nu-do');
	}

	async stroke(from: Point, to: Point) {
		await this.page.mouse.move(...from);
		await this.page.mouse.down();
		await this.page.mouse.move(...to, { steps: 12 });
		await this.page.mouse.up();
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

	/** Pictures, or an SVG, from the menu of the file. */
	async bring(files: Parameters<FileChooser['setFiles']>[0]) {
		await this.page.locator('.nu-piece [data-key=file]').click();
		const chooser = this.page.waitForEvent('filechooser');
		await this.button('Importar imagen o SVG').click();
		await this.canvasInReach(120, 200); // the menu has gone: nobody picks a file sooner
		await (await chooser).setFiles(files);
	}

	/** «Nuevo», from the menu of the file. */
	async startNew() {
		await this.page.locator('.nu-piece [data-key=file]').click();
		await this.button('Nuevo').click();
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

/** The page lives on another day, in its own time: its clock goes on as always, from there. */
export async function onDay(page: Page, day: string) {
	await page.addInitScript(day => {
		const Today = Date, ahead = new Today(day).getTime() - Today.now();
		window.Date = class extends Today {
			constructor(...when: []) { if (when.length) super(...when); else super(Today.now() + ahead); }
			static now() { return Today.now() + ahead; }
		} as DateConstructor;
	}, day);
}

/** The interface before the new one, as `?interfaz=actual` leaves it: for what is only there. In this page and in the tabs that it opens. */
export const interfaceBefore = (page: Page) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'actual'));

export async function prepare(page: Page) {
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(() => {
		localStorage.setItem('diorame-language', 'es');
		localStorage.setItem('diorame-onboarding-seen', 'true');
		localStorage.setItem('diorame-tour-seen', 'true');
		localStorage.setItem('diorame-help-offered', 'true');
		if (!localStorage.getItem('e2e-first-time')) localStorage.setItem('diorame-letter-seen', 'true');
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
