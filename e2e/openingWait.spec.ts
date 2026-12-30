// The wait over the canvas while a drawing opens (utils/canvasWait.ts).
import { readFileSync } from 'node:fs';
import { test } from './app';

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
