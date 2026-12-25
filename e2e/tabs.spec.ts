// One safety copy per tab (src/utils/autosave.ts). Until v3.40.0 there was a single one, and each tab wrote over the other's.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Copy = { id: string; shapes: number; pictures: number };

/** Every copy there is, whatever tab it belongs to. */
const copies = (page: Page) => page.evaluate(() => new Promise<Copy[]>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve([]); return; }
		const store = db.transaction('keyval').objectStore('keyval');
		const all = store.getAll(), keys = store.getAllKeys();
		store.transaction.oncomplete = () => {
			db.close();
			resolve(keys.result.map(String).flatMap((key, i) => (/^diorame-(autosave-v1$|copy:)/.test(key) ? [{
				id: key, shapes: all.result[i].shapes.length,
				pictures: keys.result.filter(k => String(k).startsWith(key === 'diorame-autosave-v1' ? 'diorame-autosave-image:' : key.replace('copy:', 'copy-image:') + ':')).length,
			}] : [])));
		};
	};
}));
const shapes = async (page: Page) => (await copies(page)).map(c => c.shapes).sort();

/** Another tab with `n` strokes on its canvas, written in its copy. */
async function tabWith(app: App, n: number) {
	const other = await app.tab();
	await other.startDrawing();
	await strokes(other, n);
	return other;
}
async function strokes(app: App, n: number) {
	for (let i = 0; i < n; i++) await app.stroke([500, 300 + 60 * i], [800, 320 + 60 * i]);
	await expect.poll(async () => shapes(app.page), { timeout: 15_000 }).toContain(n);
}
/** Noise, which no compression makes lighter: 4 bytes per pixel and a third more in base64. */
async function picture(app: App, side = 40) {
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	const png = await app.page.evaluate(async side => {
		const canvas = new OffscreenCanvas(side, side), ctx = canvas.getContext('2d')!, image = ctx.createImageData(side, side);
		for (let k = 0; k < image.data.length; k += 65536) crypto.getRandomValues(image.data.subarray(k, k + 65536));
		for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255;
		ctx.putImageData(image, 0, 0);
		const reader = new FileReader();
		reader.readAsDataURL(await canvas.convertToBlob());
		await new Promise(resolve => { reader.onload = resolve; });
		return (reader.result as string).split(',')[1];
	}, side);
	await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
}
const resume = (app: App) => app.button('Continuar trabajo anterior');
async function recovered(app: App) {
	await resume(app).click();
	await app.canvasInReach();
	return (await app.save('recuperado')).shapes.length;
}

test('two tabs closed with unsaved work: both drawings come back, the latest first', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const other = await tabWith(app, 2);
	expect(await shapes(page)).toEqual([1, 2]);
	const back = await app.tab(), again = await app.tab();
	await page.close();
	await other.page.close();

	await back.open();
	expect(await recovered(back)).toBe(2);
	await again.open();
	expect(await recovered(again)).toBe(1);
});

test('a page too busy to start on time: the drawing of the closed tab is offered all the same', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const back = await app.tab();
	await page.close();
	await back.page.addInitScript(() => {
		const request = navigator.locks.request.bind(navigator.locks) as (...args: unknown[]) => Promise<unknown>;
		let asks = 0;
		navigator.locks.request = ((name: string, options: LockOptions, callback: unknown) => {
			const asked = request(name, options, callback);
			// Longer than PATIENCE_MS, with the answer waiting to be heard.
			if (!asks++) for (const until = performance.now() + 1300; performance.now() < until;);
			return asked;
		}) as typeof navigator.locks.request;
	});
	await back.open();
	expect(await recovered(back)).toBe(1);
});

test('opened again while the closed tab is still on its way out: its drawing is the one offered', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const other = await tabWith(app, 2);
	const latest = await other.page.evaluate(() => sessionStorage.getItem('diorame-copy'));
	const back = await app.tab();
	// The browser lets go of what a closed tab held a moment after closing it.
	await back.page.addInitScript(id => { void navigator.locks.request(`diorame-copy:${id}`, () => new Promise(resolve => { setTimeout(resolve, 500); })); }, latest);
	await page.close();
	await other.page.close();
	await back.open();
	expect(await recovered(back)).toBe(2);
});

test('a tab lets go of its copy as it closes, with the last stroke in it', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await app.stroke([500, 500], [800, 520]);
	await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); });
	await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).held!.map(l => l.name))).toEqual([]);
	expect(await shapes(page)).toEqual([2]);
});

test('a copy passed over is not written over: it is offered on the next visit', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const back = await app.tab();
	await page.close();
	await back.page.addInitScript(() => {
		const request = navigator.locks.request.bind(navigator.locks) as (...args: unknown[]) => Promise<unknown>;
		let busy: unknown;
		navigator.locks.request = ((...args: unknown[]) => {
			busy ??= args[0];
			return args[0] === busy ? Promise.reject(new DOMException('busy', 'AbortError')) : request(...args);
		}) as typeof navigator.locks.request;
	});
	await back.startDrawing();
	await strokes(back, 2);
	expect(await shapes(back.page)).toEqual([1, 2]);
	await back.save('dos');
	const next = await app.tab();
	await back.page.close();
	await next.open();
	expect(await recovered(next)).toBe(1);
});

test('saving and discarding in one tab leave the copy of the other alone, its pictures too', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await picture(app);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toMatchObject([{ shapes: 2, pictures: 1 }]);
	const other = await tabWith(app, 3);
	await other.stroke([500, 600], [800, 620]);
	await expect.poll(() => shapes(page), { timeout: 15_000 }).toEqual([2, 4]);
	await other.save('otro');
	await other.page.close();
	expect((await copies(page)).find(c => c.shapes === 2)).toMatchObject({ pictures: 1 });
	await page.reload();
	await resume(app).click();
	await app.canvasInReach();
	const saved = await app.save('con foto') as unknown as { shapes: unknown[]; images: object };
	expect([saved.shapes.length, Object.keys(saved.images).length]).toEqual([2, 1]);
});

test('a reload brings back the drawing of that tab, not a later one from a closed tab', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const other = await tabWith(app, 2);
	await other.page.close();
	await page.reload();
	expect(await recovered(app)).toBe(1);
});

test('a duplicated tab is offered nothing of the first, and does not write over it', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const popup = page.waitForEvent('popup');
	await page.evaluate(() => { window.open(location.href); }); // it takes a copy of sessionStorage with it, as «Duplicar»
	const twin = await app.tab();
	await twin.page.close();
	Object.assign(twin, { page: await popup });
	await expect(twin.button('Empezar a dibujar')).toBeVisible();
	await twin.page.waitForTimeout(1500);
	await expect(resume(twin)).toHaveCount(0);
	await twin.button('Empezar a dibujar').click();
	await twin.canvasInReach();
	await strokes(twin, 2);
	expect(await shapes(page)).toEqual([1, 2]);
});

/** The only copy there is, as v3.40.0 leaves it: the drawing and its pictures, and nothing about whose they are. */
const asBefore = (page: Page) => page.evaluate(() => new Promise<void>(resolve => {
	sessionStorage.clear();
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const store = request.result.transaction('keyval', 'readwrite').objectStore('keyval');
		const all = store.getAll(), keys = store.getAllKeys();
		keys.onsuccess = () => keys.result.map(String).forEach((key, i) => {
			if (!key.startsWith('diorame-copy')) return;
			store.delete(key);
			if (key.startsWith('diorame-copy:')) store.put(all.result[i], 'diorame-autosave-v1');
			if (key.startsWith('diorame-copy-image:')) store.put(all.result[i], `diorame-autosave-image:${key.split(':')[2]}`);
		});
		store.transaction.oncomplete = () => { request.result.close(); resolve(); };
	};
}));

test('the one copy of the version before is recovered, with its picture', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await picture(app);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toMatchObject([{ shapes: 2, pictures: 1 }]);
	await asBefore(page);
	expect(await copies(page)).toEqual([{ id: 'diorame-autosave-v1', shapes: 2, pictures: 1 }]);
	const back = await app.tab();
	await page.close();
	await back.open();
	expect(await recovered(back)).toBe(2);
});

// It wrote over the drawing recovered in the new one, and took its picture away for good.
test('a tab still open with the version before writes its own copy, and leaves the recovered drawing alone', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await picture(app);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toMatchObject([{ shapes: 2, pictures: 1 }]);
	await asBefore(page);
	const back = await app.tab(), next = await app.tab();
	await page.close();
	await back.open();
	await resume(back).click();
	await back.canvasInReach();
	// As v3.40.0 writes: its drawing, and out with the pictures that are not of it.
	await back.page.evaluate(() => new Promise<void>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const store = request.result.transaction('keyval', 'readwrite').objectStore('keyval');
			const shape = (k: number) => ({ id: `s${k}`, color: '#1a1a1a', zIndex: 0, points: [{ x: -200, y: k * 40 }, { x: 200, y: k * 40 }, { x: 200, y: k * 40 + 20 }] });
			store.put({ shapes: [1, 2, 3, 4, 5].map(shape), totalLayers: 1, projectName: 'la otra', imageIds: [] }, 'diorame-autosave-v1');
			store.delete(IDBKeyRange.bound('diorame-autosave-image:', 'diorame-autosave-image:\uffff'));
			store.transaction.oncomplete = () => { request.result.close(); resolve(); };
		};
	}));
	await back.page.keyboard.press('b'); // the picture left the Move tool
	await back.stroke([500, 600], [800, 620]);
	await expect.poll(() => shapes(back.page), { timeout: 15_000 }).toEqual([3, 5]);
	await back.page.reload();
	await resume(back).click();
	await back.canvasInReach();
	const saved = await back.save('con foto') as unknown as { shapes: unknown[]; images: object };
	expect([saved.shapes.length, Object.keys(saved.images).length]).toEqual([3, 1]);
	await next.open();
	await resume(next).click();
	await next.canvasInReach();
	expect((await next.save()).shapes).toHaveLength(5);
});

// Safari keeps the page as it was, but not its hold on the copy.
test('back on the page as it was left, with its copy in another tab: each goes on in its own', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	const mine = await page.evaluate(() => sessionStorage.getItem('diorame-copy'));
	await page.evaluate(id => navigator.locks.request(`diorame-copy:${id}`, { steal: true }, () => { /* taken away */ }).catch(() => {}), mine);
	const other = await app.tab();
	await other.open();
	await resume(other).click();
	await other.canvasInReach();
	await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
	await other.stroke([500, 500], [800, 520]);
	await app.stroke([500, 600], [800, 620]);
	await app.stroke([500, 650], [800, 670]);
	await expect.poll(() => shapes(page), { timeout: 15_000 }).toEqual([2, 3]);
});

// It came back with the pictures gone and not a word; a file in the same state says so.
test('a drawing recovered without its pictures says so', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await picture(app);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toMatchObject([{ shapes: 2, pictures: 1 }]);
	await page.evaluate(() => new Promise<void>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const t = request.result.transaction('keyval', 'readwrite');
			t.objectStore('keyval').delete(IDBKeyRange.bound('diorame-copy-image:', 'diorame-copy-image:\uffff'));
			t.oncomplete = () => { request.result.close(); resolve(); };
		};
	}));
	await page.reload();
	await resume(app).click();
	await expect(page.getByText('Faltan las imágenes de este dibujo')).toBeVisible();
	await app.canvasInReach();
	expect((await app.save('sin fotos')).shapes).toHaveLength(1);
});

const LEFT = /:n\d+$/;
/** Copies left by closed tabs, the oldest first, with 1, 2, 3… shapes and 4 MB each. */
const leaveCopies = (page: Page, n: number) => page.evaluate(n => new Promise<void>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const t = request.result.transaction('keyval', 'readwrite'), store = t.objectStore('keyval');
		for (let i = 1; i <= n; i++) {
			const weight = new Uint8Array(4 * 1024 * 1024);
			for (let k = 0; k < weight.length; k += 65536) crypto.getRandomValues(weight.subarray(k, k + 65536));
			const shape = (k: number) => ({ id: `s${k}`, color: '#1a1a1a', zIndex: 0, points: [{ x: -200, y: k * 40 }, { x: 200, y: k * 40 }, { x: 200, y: k * 40 + 20 }] });
			store.put({ shapes: Array.from({ length: i }, (_, k) => shape(k)), totalLayers: 1, projectName: `copia ${i}`, imageIds: [], weight }, `diorame-copy:n${i}`);
			store.put({ id: `n${i}`, at: Date.now() - 1e6 + i }, `diorame-copy-info:n${i}`);
		}
		t.oncomplete = () => { request.result.close(); resolve(); };
	};
}), n);

test('with no space left the oldest closed copies make room, and the latest never goes', async ({ app, page, baseURL }) => {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Storage.overrideQuotaForOrigin', { origin: baseURL!, quotaSize: 30 * 1024 * 1024 });
	await app.startDrawing();
	await strokes(app, 1);
	await leaveCopies(page, 6);
	const own = async () => (await copies(page)).find(c => !LEFT.test(c.id));
	const closed = async () => (await copies(page)).map(c => c.id).filter(id => LEFT.test(id));

	await picture(app, 1400);
	await expect.poll(own, { timeout: 15_000 }).toMatchObject({ shapes: 2, pictures: 1 });
	const left = await closed();
	expect(left).toEqual([2, 3, 4, 5, 6].map(n => `diorame-copy:n${n}`)); // no more of them than it needs

	for (let i = 0; i < 3; i++) await picture(app, 1400);
	await expect(page.getByText('El autoguardado no funciona')).toBeVisible({ timeout: 15_000 });
	expect(await closed()).toEqual(['diorame-copy:n6']);
	expect((await own())!.shapes).toBeGreaterThanOrEqual(2);
});

test('copies of closed tabs do not pile up: the ten latest stay', async ({ app, page }) => {
	await app.startDrawing();
	await strokes(app, 1);
	await leaveCopies(page, 12);
	await page.reload();
	await expect(resume(app)).toBeVisible();
	await expect.poll(async () => (await copies(page)).length).toBe(11); // and this tab's own
	expect((await copies(page)).map(c => c.shapes)).not.toContain(2);
	expect(await recovered(app)).toBe(1);
});

// The last layer copied (src/utils/layerClipboard.ts) shares the browser's room with the copies.
const layerKept = (page: Page) => page.evaluate(() => new Promise<boolean>(resolve => {
	const request = indexedDB.open('diorame-clipboard');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('layer')) { db.close(); resolve(false); return; }
		const count = db.transaction('layer').objectStore('layer').count();
		count.onsuccess = () => { db.close(); resolve(count.result > 0); };
	};
}));
async function copyLayer(app: App) {
	await app.canvasInReach();
	await app.page.keyboard.press('Control+c');
	await expect(app.page.getByText(/^Capa copiada/).first()).toBeVisible();
	await expect.poll(() => layerKept(app.page)).toBe(true);
}

test('ten copies of closed tabs and a copied layer live together, and the layer is pasted in another tab', async ({ app, page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await app.startDrawing();
	await strokes(app, 1);
	await leaveCopies(page, 10);
	await copyLayer(app);
	expect(await copies(page)).toHaveLength(11);

	const mine = await app.save('mia'), other = await app.tab();
	await other.open();
	await resume(other).click(); // the latest of the ten
	await other.canvasInReach();
	await other.page.keyboard.press('Control+v');
	await expect(other.page.getByText('2/2', { exact: true })).toBeVisible();
	const { shapes: pasted } = await other.save();
	expect(pasted).toHaveLength(11);
	expect(pasted.at(-1)!.points).toHaveLength(mine.shapes[0].points.length); // the stroke itself, not its SVG
	expect(await layerKept(page)).toBe(true);
	expect((await copies(page)).map(c => c.id).filter(id => LEFT.test(id))).toHaveLength(10);
});

test('with no space left the copied layer goes before any drawing', async ({ app, page, context, baseURL }) => {
	const cdp = await context.newCDPSession(page);
	await cdp.send('Storage.overrideQuotaForOrigin', { origin: baseURL!, quotaSize: 64 * 1024 * 1024 });
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await app.startDrawing();
	await strokes(app, 1);
	await picture(app, 1400);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toMatchObject([{ shapes: 2, pictures: 1 }]);
	await leaveCopies(page, 10);
	await copyLayer(app);

	await picture(app, 1400); // about 10 MB, as the copied layer
	await expect.poll(async () => (await copies(page)).find(c => !LEFT.test(c.id)), { timeout: 15_000 }).toMatchObject({ shapes: 3, pictures: 2 });
	expect(await layerKept(page)).toBe(false);
	expect(await copies(page)).toHaveLength(11);
	await expect(page.getByText('El autoguardado no funciona')).toBeHidden();

	await app.canvasInReach();
	await page.keyboard.press('Control+v'); // still in the memory of its tab
	await expect(page.getByText('3/3', { exact: true })).toBeVisible();
});

// Where saving is a download: the app cannot know whether the file was taken.
test('a cancelled download loses nothing: the drawing is offered on the next visit', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const download = page.waitForEvent('download');
	await page.keyboard.press('Control+s');
	await app.nameIt('mío');
	await (await download).cancel();
	await expect.poll(() => shapes(page)).toEqual([1]);
	await page.reload();
	await resume(app).click();
	await app.canvasInReach();
	expect((await app.save()).shapes).toHaveLength(1);
});

test('a downloaded drawing is not asked about, and the next one does not take its place', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.save('uno');
	await expect.poll(() => shapes(page)).toEqual([1]);

	// In the same visit…
	await app.button('Nuevo').click();
	await app.button('Borrar').click();
	await app.canvasInReach();
	await strokes(app, 2);
	expect(await shapes(page)).toEqual([1, 2]);
	await app.save('dos');

	// …and in the next one: nothing in the way.
	await page.reload();
	await expect(resume(app)).toBeVisible();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await strokes(app, 3);
	expect(await shapes(page)).toEqual([1, 2, 3]);

	// What was never saved comes first.
	const next = await app.tab();
	await page.close();
	await next.open();
	expect(await recovered(next)).toBe(3);
});

test('an older file of a downloaded drawing does not take its place', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 300], [800, 320]);
	const first = await app.save('mío');
	await strokes(app, 1);
	await app.stroke([500, 360], [800, 380]);
	await app.save();
	await expect.poll(() => shapes(page)).toEqual([3]);
	await page.reload();
	await app.openFile('mío.dior', first);
	await app.stroke([500, 500], [800, 520]);
	await expect.poll(() => shapes(page), { timeout: 15_000 }).toEqual([2, 3]);
});
