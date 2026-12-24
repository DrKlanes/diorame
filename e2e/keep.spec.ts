// The ways a drawing used to be lost without a word (docs/guardado-seguro.md): each one, done as a person would.
import { test, expect, type App } from './app';

/** What the autosave holds: how many shapes, 0 with none. */
const autosaved = (app: App) => app.page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').get('diorame-autosave-v1');
		get.onsuccess = () => { db.close(); resolve(get.result?.shapes.length ?? 0); };
	};
}));

/** What is on the canvas after recovering the last session's drawing. */
async function recovered(app: App) {
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	return app.save('recuperado');
}

// The write was asked for, and the page went before the database had closed it.
test('leaving right after a stroke keeps the stroke', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await expect.poll(() => autosaved(app), { timeout: 15_000 }).toBe(1);
	await app.stroke([500, 500], [800, 470]);
	await page.reload();
	expect((await recovered(app)).shapes).toHaveLength(2);
});
