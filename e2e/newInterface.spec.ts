// The new DRAW interface, on trial: only there with ?interfaz=nueva (src/utils/newInterface.ts).
import type { Page } from '@playwright/test';
import { test, expect } from './app';

/** A contact on the palette, with a radius: 15 px is a fingertip, 60 a palm. */
async function touch(page: Page, colour: string, radius: number) {
	const cdp = await page.context().newCDPSession(page);
	const box = (await page.getByRole('button', { name: colour, exact: true }).boundingBox())!;
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2, radiusX: radius, radiusY: radius };
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
	await page.waitForTimeout(100);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await cdp.detach();
}

test('with the new interface on: choose, draw and undo; a palm on the palette chooses nothing', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	const pressed = (name: string) => expect(app.button(name)).toHaveAttribute('aria-pressed', 'true');

	await app.button('Pincel').click();
	await pressed('Pincel');
	await touch(page, 'Rojo', 60);
	await pressed('Negro');
	await touch(page, 'Rojo', 15);
	await pressed('Rojo');

	await app.canvasInReach();
	await app.stroke([400, 250], [800, 300]);
	await app.stroke([400, 350], [800, 400]);
	await app.button('Deshacer').click();
	const saved = await app.save('nueva');
	expect(saved.shapes).toHaveLength(1);
	expect(saved.shapes[0]).toMatchObject({ color: '#e73d3d' });
});

test('with it off, today\'s palette and toolbar, and nothing of the new one is downloaded', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (/NewInterface|parkinsans|new-tools/.test(r.url())) asked.push(r.url()); });
	await app.startDrawing();
	await expect(page.getByText('Principal', { exact: true })).toBeVisible();
	await app.stroke([400, 250], [800, 300]);
	await page.waitForLoadState('networkidle');
	expect(asked).toEqual([]);
});
