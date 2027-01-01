// The wait over the canvas while a drawing opens (utils/canvasWait.ts).
import { readFileSync } from 'node:fs';
import { test, expect } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));

test('a drawing that opens in just the second the wait takes to show is not left under it', async ({ app, page }) => {
	// The timer that shows it, held until the frame that ends it: between the two there is no time to paint.
	await page.addInitScript(() => {
		const held = new Map<number, () => void>(), { setTimeout: later, clearTimeout: drop, requestAnimationFrame: frame } = window;
		let last = -1;
		window.setTimeout = ((run: () => void, ms = 0, ...rest: unknown[]) => { if (ms < 900 || ms > 1000) return later(run, ms, ...rest); held.set(--last, run); return last; }) as typeof window.setTimeout;
		window.clearTimeout = id => { if (!held.delete(id as number)) drop(id); };
		window.requestAnimationFrame = run => frame(at => {
			const source = String(run);
			if (source.includes('.done()') && !source.includes('requestAnimationFrame')) { held.forEach(show => show()); held.clear(); }
			run(at);
		});
	});
	await app.open();
	await app.openFile('justo.dior', example);
});

test('in the new interface a wait is the owl of the logo on the paper, moved only by what does not wait for the page', async ({ app, page }) => {
	// The frame that ends it, held until it is let go
	await page.addInitScript(() => {
		localStorage.setItem('diorame-interfaz', 'nueva');
		const frame = window.requestAnimationFrame;
		window.requestAnimationFrame = run => {
			const source = String(run);
			if (!source.includes('.done()') || source.includes('requestAnimationFrame')) return frame(run);
			Object.assign(window, { letGo: () => frame(run) });
			return 0;
		};
	});
	await app.startDrawing();
	const wait = page.locator('[data-wait]'), chooser = page.waitForEvent('filechooser');
	await page.keyboard.press('Control+o');
	await app.button('Abrir archivo…').click();
	await (await chooser).setFiles({ name: 'largo.dior', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(example)) });
	await expect(wait.getByRole('status')).toHaveText('Abriendo el dibujo…');
	await expect(wait.locator('img')).toHaveCount(2);
	await expect(wait.locator('canvas, [data-box]')).toHaveCount(0);
	expect(await wait.locator('p').evaluate(el => getComputedStyle(el).fontFamily)).toContain('Parkinsans');
	const moved = () => page.evaluate(() => document.getAnimations().filter(a => (a as CSSAnimation).animationName?.startsWith('nu-wait-'))
		.flatMap(a => (a.effect as KeyframeEffect).getKeyframes().flatMap(Object.keys)).filter(key => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)));
	expect([...new Set(await moved())].sort()).toEqual(['opacity', 'transform']);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect.poll(async () => (await moved()).length).toBe(0);
	// The same owl in the dark, on its blot of paper, and nothing moves
	const pieces = () => wait.locator('img, p').evaluateAll(all => all.map(el => { const { x, y } = el.getBoundingClientRect(); return [(el as HTMLImageElement).src, x, y]; }));
	const light = await pieces(), blot = wait.locator('.nu-wait-owl svg');
	await expect(blot).toHaveCSS('opacity', '0');
	await page.keyboard.press('Shift+D');
	await expect(blot).toHaveCSS('opacity', '1');
	expect(await pieces()).toEqual(light);
	for (const picture of await wait.locator('img').all()) await expect(picture).toHaveCSS('filter', 'none');
	await page.evaluate(() => (window as unknown as { letGo: () => void }).letGo());
	await expect(wait).toHaveCount(0);
	expect(app.errors).toEqual([]);
});
