// The speed of the cameras, up to 3: the slider of the interface before, with the mouse, a finger and the keys (the viewfinder of the new one,
// newInterfaceCinema.spec.ts), and the drawing that keeps it.
import { readFileSync } from 'node:fs';
import { test, expect, interfaceBefore, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
const speedOf = (app: App) => app.page.getByRole('slider', { name: 'Velocidad de la cámara' });
const reads = (app: App, text: string) => expect(speedOf(app)).toHaveAttribute('aria-valuetext', text);

async function openAt(app: App, cinematicSpeed: number) {
	await app.open();
	await app.openFile('veloz.dior', { ...example, projectName: 'veloz', cinematicType: 'arc', cinematicSpeed });
	await app.button('Cine').click();
	await expect(speedOf(app)).toBeVisible();
}

test('the slider reaches 3, and 1 is easy to land on with the mouse and with a finger', async ({ app, page }) => {
	await interfaceBefore(page);
	await openAt(app, 0.5);
	const { x, y, width, height } = (await speedOf(app).boundingBox())!;
	const at = (px: number) => [x + width / 2 + px, y + height / 2] as const;
	await page.mouse.click(x + width - 3, y + height / 2);
	await reads(app, '3.0');
	// Anywhere within 9 px of the middle.
	for (const px of [-9, 0, 9]) {
		await page.mouse.click(x + 3, y + height / 2);
		await reads(app, '0.1');
		await page.mouse.click(...at(px));
		await reads(app, '1.0');
	}
	// A drag stops there too, and goes on.
	await page.mouse.down();
	await page.mouse.move(...at(-6), { steps: 5 });
	await reads(app, '1.0');
	await page.mouse.move(...at(20), { steps: 5 });
	await reads(app, '1.6');
	await page.mouse.up();
	// A finger, as Safari on iPad gives it: the app's own code moves the slider (utils/rangeTouch.ts).
	await speedOf(app).evaluate((el, [cx, cy]) => {
		const send = (type: string) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: cy }));
		send('pointerdown'); send('pointerup');
	}, at(8));
	await reads(app, '1.0');
});

test('the arrow keys go through every speed without getting stuck on 1', async ({ app, page }) => {
	await interfaceBefore(page);
	await openAt(app, 0.8);
	await speedOf(app).focus();
	for (const text of ['0.9', '1.0', '1.2', '1.4']) { await page.keyboard.press('ArrowRight'); await reads(app, text); }
	for (const text of ['1.2', '1.0', '0.9']) { await page.keyboard.press('ArrowLeft'); await reads(app, text); }
	await page.keyboard.press('End');
	await reads(app, '3.0');
	await page.keyboard.press('Home');
	await reads(app, '0.1');
});

test('a drawing at more than 1 is opened, saved, recovered and shown in the viewer', async ({ app, page }) => {
	await openAt(app, 2.4);
	await reads(app, 'Velocidad ×2,4');
	await speedOf(app).focus();
	await page.keyboard.press('ArrowRight');
	await reads(app, 'Velocidad ×2,6');
	// The backup copy the app makes by itself.
	const copy = () => page.evaluate(() => new Promise<number | null>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(null); return; }
			const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-heavy:\uffff'));
			get.onsuccess = () => { db.close(); resolve(get.result.find(d => d?.cinematicSpeed !== undefined)?.cinematicSpeed ?? null); };
		};
	}));
	await expect.poll(copy, { timeout: 15_000 }).toBe(2.6);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	await app.button('Cine').click();
	await reads(app, 'Velocidad ×2,6');
	const saved = await app.save() as unknown as { cinematicSpeed: number };
	expect(saved.cinematicSpeed).toBe(2.6);

	// The viewer moves by its own rules: the same picture whatever the speed. Without the effects that move by themselves, and
	// without a layer, to tell it from the example it starts with.
	const still = { ...example, shapes: example.shapes.filter((s: { zIndex: number }) => s.zIndex !== -450), postProcessingEnabled: { ...example.postProcessingEnabled, wiggle: false, grain: false } };
	await page.goto('/?ver=1');
	const picture = () => page.locator('canvas').first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
	const settled = async () => { let last = ''; await expect.poll(async () => { const now = await picture(), same = now === last; last = now; return same; }, { intervals: [400] }).toBe(true); return last; };
	const view = async (cinematicSpeed: number) => {
		const chooser = page.waitForEvent('filechooser');
		await app.button('Abrir tu .dior').click();
		await (await chooser).setFiles({ name: 'veloz.dior', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify({ ...still, cinematicType: 'arc', cinematicSpeed })) });
	};
	await expect(app.button('Abrir tu .dior')).toBeVisible();
	const before = await picture();
	await view(2.6);
	await expect.poll(picture).not.toBe(before);
	await page.waitForTimeout(1500);
	const fast = await settled();
	expect(fast).not.toBe(before);
	await view(1);
	await page.waitForTimeout(1500);
	expect(await settled()).toBe(fast);
	expect(app.errors).toEqual([]);
});
