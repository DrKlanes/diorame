// The safety copy of a heavy drawing, in blocks (src/utils/autosave.ts), as it is used. Cut short while it is written:
// e2e/cutSave.spec.ts. With a light one, whose copy is what it always was: e2e/keep.spec.ts and tabs.spec.ts.
import type { App } from './app';
import { copies, drawing, ENGINES, expect, kept, openIn, recover, test } from './heavy';

const stroke = (app: App, y = 650) => app.stroke([500, y], [800, y + 20]);
const count = async (app: App) => (await copies(app.page.context())).map(c => c.shapes.length).sort((a, b) => a - b);
const written = (app: App, ...shapes: number[]) => expect.poll(() => count(app), { timeout: 15_000 }).toEqual(shapes);

for (const engine of ENGINES) {
	test.describe(engine, () => {
		test.use({ engine });

		// In one record, Chrome lost it: from some 1 MB on it stores a value apart, and the page was no longer there.
		test('leaving right after a stroke keeps the stroke', async ({ browserOf, options }) => {
			for (const wait of [0, 400, 900]) {
				const context = await browserOf.newContext(options), app = await openIn(context);
				await app.open();
				await app.openFile('pesado.dior', drawing(400));
				await stroke(app);
				await app.page.waitForTimeout(wait);
				await app.page.reload();
				await app.button('Continuar trabajo anterior').click();
				await app.canvasInReach();
				expect((await app.save()).shapes, `${wait} ms later`).toHaveLength(401);
				expect(app.errors).toEqual([]);
				await context.close();
			}
		});

		test('a heavy copy of the version before is recovered, and goes on in blocks', async ({ browserOf, options }) => {
			const context = await browserOf.newContext(options), before = await openIn(context);
			await before.open();
			// As v3.45.0 leaves it: the whole drawing in one record.
			await before.page.evaluate(drawing => new Promise<void>(resolve => {
				const request = indexedDB.open('keyval-store');
				request.onsuccess = () => {
					const store = request.result.transaction('keyval', 'readwrite').objectStore('keyval');
					store.put({ ...drawing, imageIds: [], downloaded: false }, 'diorame-copy:n1');
					store.put({ id: 'n1', at: Date.now(), downloaded: false }, 'diorame-copy-info:n1');
					store.transaction.oncomplete = () => { request.result.close(); resolve(); };
				};
			}), drawing(26));
			await before.page.close();
			const app = await openIn(context);
			await recover(app);
			expect(await kept(context)).toMatchObject({ blocks: 0 });
			await stroke(app);
			await written(app, 27);
			expect((await kept(context)).blocks).toBeGreaterThan(1);
			await app.page.reload();
			await app.button('Continuar trabajo anterior').click();
			await app.canvasInReach();
			expect((await app.save()).shapes).toHaveLength(27);
			await context.close();
		});

		test('two tabs with the same drawing: what one does leaves the copy of the other whole', async ({ browserOf, options }) => {
			const context = await browserOf.newContext(options), one = await openIn(context), two = await openIn(context);
			for (const [i, app] of [one, two].entries()) {
				await app.open();
				await app.openFile('pesado.dior', drawing(26));
				for (let k = 0; k <= i; k++) await stroke(app, 600 + 40 * k);
			}
			await written(one, 27, 28);
			for (let k = 0; k < 3; k++) await one.page.keyboard.press('Control+z');
			await one.page.keyboard.press('m');
			await one.stroke([650, 420], [700, 440]);
			await written(one, 26, 28);
			await one.page.close();
			await two.page.reload();
			await two.button('Continuar trabajo anterior').click();
			await two.canvasInReach();
			expect((await two.save()).shapes).toHaveLength(28);
			await context.close();
		});

		test('blocks nobody names are cleared, and those of a copy are not', async ({ browserOf, options }) => {
			const context = await browserOf.newContext(options), app = await openIn(context);
			await app.open();
			await app.openFile('pesado.dior', drawing(26));
			await stroke(app);
			await written(app, 27);
			const blocks = (add?: string[]) => app.page.evaluate(add => new Promise<string[]>(resolve => {
				const request = indexedDB.open('keyval-store');
				request.onsuccess = () => {
					const store = request.result.transaction('keyval', 'readwrite').objectStore('keyval');
					for (const key of add ?? []) store.put([], key);
					const keys = store.getAllKeys(IDBKeyRange.bound('diorame-heavy-block:', 'diorame-heavy-block:\uffff'));
					store.transaction.oncomplete = () => { request.result.close(); resolve(keys.result.map(String)); };
				};
			}), add);
			const own = await blocks(), copy = own[0].split('/')[0];
			await blocks(['diorame-heavy-block:gone/p:0', `${copy}/a page before:0`]);
			await app.page.reload();
			await app.button('Continuar trabajo anterior').click();
			await app.canvasInReach();
			await expect.poll(async () => (await blocks()).filter(k => k.includes(':gone/'))).toEqual([]);
			await stroke(app, 700);
			await written(app, 28);
			const now = await blocks();
			expect(now.filter(k => k.includes('a page before'))).toEqual([]);
			expect(now).toHaveLength((await kept(context)).blocks);
			await context.close();
		});
	});
}

test('with what is kept wiped while the app is open, the next write has the whole drawing', async ({ app, page, baseURL }) => {
	await app.open();
	await app.openFile('pesado.dior', drawing(26));
	await stroke(app);
	await written(app, 27);
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Storage.clearDataForOrigin', { origin: new URL(baseURL!).origin, storageTypes: 'indexeddb' });
	await stroke(app, 700);
	// Looked at before the app has made it again, it would be made empty.
	await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).length), { timeout: 15_000 }).toBeGreaterThan(0);
	await written(app, 28);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect((await app.save()).shapes).toHaveLength(28);
});
