// The interface before the new one: its text panel is a file of its own, and it has to be here before the canvas is tapped. iPadOS only brings its
// keyboard up for a focus given during the tap.
import { test, expect, interfaceBefore } from './app';

test('the first text has the cursor within the tap that opens it', async ({ app, page }) => {
	await interfaceBefore(page);
	await app.startDrawing();
	const panel = page.waitForResponse(/TextSessionPanel-.*\.js/);
	await page.keyboard.press('t');
	await (await panel).finished();
	// Here, and run: nothing on the page says so until a text is open.
	await page.waitForTimeout(500);
	await page.evaluate(() => {
		window.addEventListener('pointerdown', () => { setTimeout(() => { document.title = document.activeElement?.tagName ?? ''; }); }, { once: true, capture: true });
	});
	await page.mouse.click(650, 420);
	await expect(page).toHaveTitle('TEXTAREA');
});
