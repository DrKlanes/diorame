// The moments speed.mjs measures and profile.mjs takes apart: how a drawing is opened with the clock of its frames, and the gestures.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const A = (type, payload) => (payload === undefined ? { type } : { type, payload });
const ALL_FX = ['grain', 'fog', 'dof', 'glow', 'vignette'].map(n => A('TOGGLE_FX', n));
const draw = (...actions) => [A('SET_MODE', 'drawing'), ...actions], cine = (...actions) => [A('SET_MODE', 'cinematic'), ...actions];
/** name: [actions before, gesture, actions after]. */
export const WHAT = {
	stroke: [draw(A('SET_CURRENT_LAYER', 5), A('SET_TOOL', 'brush')), 'stroke', [A('UNDO')]],
	'stroke, middle layer': [draw(A('SET_CURRENT_LAYER', 2), A('SET_TOOL', 'brush')), 'stroke', [A('UNDO')]],
	// Tinta as it comes and with its Suavizado on, over a layer of its own: on one with strokes, the change of mode would redo them all.
	'ink stroke': [draw(A('SET_CURRENT_LAYER', 5), A('ADD_LAYER'), A('SET_TOOL', 'brush'), A('SET_BRUSH_MODE', 'ink')), 'stroke', [A('UNDO'), A('UNDO')]],
	'smooth ink stroke': [draw(A('SET_CURRENT_LAYER', 5), A('ADD_LAYER'), A('SET_TOOL', 'brush'), A('SET_BRUSH_MODE', 'ink'), A('TOGGLE_BRUSH_SMOOTHING')), 'stroke', [A('UNDO'), A('TOGGLE_BRUSH_SMOOTHING'), A('UNDO')]],
	eraser: [draw(A('SET_CURRENT_LAYER', 5), A('SET_TOOL', 'eraser')), 'stroke', [A('UNDO')]],
	pan: [draw(A('SET_TOOL', 'brush')), 'pan', [A('RESET_DRAWING_VIEW')]],
	zoom: [draw(A('SET_TOOL', 'brush')), 'pinch', [A('RESET_DRAWING_VIEW')]],
	hover: [draw(A('SET_TOOL', 'brush')), 'hover', []],
	arc: [cine(A('SET_CINEMATIC_TYPE', 'arc')), 'look', []],
	'arc, effects': [cine(A('SET_CINEMATIC_TYPE', 'arc'), ...ALL_FX), 'look', ALL_FX],
	'arc, Tinta viva': [cine(A('SET_CINEMATIC_TYPE', 'arc'), A('TOGGLE_FX', 'livingInk')), 'look', [A('TOGGLE_FX', 'livingInk')]],
	flat: [cine(A('SET_CINEMATIC_TYPE', 'flat')), 'look', []],
	'drag in Cine': [cine(A('SET_CINEMATIC_TYPE', 'arc')), 'drag', []],
};

export async function openScene(browser, url, scene) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block', hasTouch: true });
	const page = await context.newPage();
	page.setDefaultTimeout(120_000);
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(() => {
		localStorage.setItem('diorame-language', 'es'); localStorage.setItem('diorame-onboarding-seen', 'true'); localStorage.setItem('diorame-tour-seen', 'true');
		const W = window.__watch = { on: false, frames: [], js: [], lag: [], waiting: [] };
		const real = window.requestAnimationFrame.bind(window);
		// The app's callbacks run inside ours: the first of a frame notes when it began, a microtask-free tail closes it.
		window.requestAnimationFrame = cb => real(t => { const t0 = performance.now(); cb(t); const t1 = performance.now(); if (W.on) W.now = (W.now ?? 0) + t1 - t0; });
		const tail = t => {
			if (W.on) {
				const end = performance.now();
				if (W.last) W.frames.push(t - W.last);
				W.js.push(W.now ?? 0); W.now = 0;
				for (const e of W.waiting) if (e <= t + 1) W.lag.push(end - e);
				W.waiting = W.waiting.filter(e => e > t + 1);
				W.last = t;
			} else { W.last = 0; W.waiting = []; }
			real(tail);
		};
		real(tail);
		window.addEventListener('pointermove', e => { if (W.on) W.waiting.push(e.timeStamp); }, true);
	});
	await page.addInitScript({ path: join(here, 'page.js') });
	await page.goto(url, { waitUntil: 'load' });
	await page.waitForSelector('[data-drawing-canvas]');
	await page.waitForTimeout(300);
	await page.evaluate(d => window.__core.do({ type: 'TOGGLE_WELCOME_MODAL' }, { type: 'LOAD_PROJECT', payload: d }), JSON.parse(readFileSync(join(here, 'out', `nucleo-${scene}.dior`), 'utf8')));
	await page.waitForTimeout(1500);
	const cdp = await context.newCDPSession(page);
	await cdp.send('Performance.enable');
	return { context, page, cdp };
}

/** Plays a gesture for `ms`, an event every 7 ms. `begin` / `end`: what to do around the part that counts. */
export async function runGesture(page, cdp, gesture, ms, { begin, end }) {
	const touch = (type, half, dx) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: half === null ? [] : [{ x: 683 - half + dx, y: 450, id: 1 }, { x: 683 + half + dx, y: 450, id: 2 }] });
	const at = i => [683 + 260 * Math.sin(i / 23), 500 + 170 * Math.sin(i / 14)];
	const held = gesture === 'stroke' || gesture === 'drag';
	await page.mouse.move(...at(0));
	if (held) await page.mouse.down();
	if (gesture === 'pinch') await touch('touchStart', 140, 0);
	for (let i = 1; i < 8; i++) if (held) await page.mouse.move(...at(i));
	await begin();
	const t0 = performance.now();
	for (let i = 8; performance.now() - t0 < ms; i++) {
		const next = performance.now() + 7;
		if (gesture === 'pinch') await touch('touchMove', 140 + 50 * Math.sin(i / 14), 30 * Math.sin(i / 20));
		else if (gesture === 'pan') await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 683, y: 450, deltaX: 9 * Math.sin(i / 9), deltaY: 7.5 * Math.cos(i / 9) });
		else if (gesture !== 'look') await page.mouse.move(...at(i));
		const left = next - performance.now();
		if (left > 0) await new Promise(r => setTimeout(r, left));
	}
	await end();
	if (held) await page.mouse.up();
	if (gesture === 'pinch') await touch('touchEnd', null);
}
