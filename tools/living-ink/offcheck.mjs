// «Tinta viva» off = the app of before, to the pixel (docs/tinta-viva.md, contract 5).
//
//   node tools/living-ink/offcheck.mjs <baseUrl> <newUrl>
//
// Two dev servers: the base branch (git archive to a temp folder, its own port and cacheDir) and this one. In a
// throwaway headless Chromium WITHOUT GPU (the accelerated raster is not repeatable between page loads), each page runs
// the pixel harnesses of tools/draw-stress (DRAW, CINEMA with FX, wiggle, pixel art, Move preview, text, HQ ×2) and the
// Ink scenes of this folder with the effect off. Every case must give the same SHA-256 on both. The new page also
// runs the Ink scenes with the effect ON: those must differ, or the check would be looking at nothing.
// Needs: node tools/draw-stress/generate.mjs and node tools/living-ink/generate.mjs (the base copy needs the scenes too).
import { chromium } from '@playwright/test';

const [baseUrl, newUrl] = process.argv.slice(2);
if (!baseUrl || !newUrl) { console.error('usage: node tools/living-ink/offcheck.mjs <baseUrl> <newUrl>'); process.exit(2); }

const INK = [
	['ink gorda · plana', { scene: 'tinta-gorda', t: 1.3 }],
	['ink gorda · plana oscuro zoom', { scene: 'tinta-gorda', t: 1.3, dark: true, zoom: 1.7, pan: { x: 60, y: -40 } }],
	['ink gorda · forward + wiggle', { scene: 'tinta-gorda', t: 1.3, type: 'forward', camera: { x: 30, y: -12, z: 480, rotation: 0.05 }, fx: { wiggle: true, fog: true } }],
	['ink gorda · orbit', { scene: 'tinta-gorda', t: 1.3, type: 'orbit', camera: { x: 260, y: 140, z: -300, rotation: 0 } }],
	['ink gorda · pixel art', { scene: 'tinta-gorda', t: 1.3, fx: { pixelArt: true } }],
	['ink gorda · HQ ×2', { scene: 'tinta-gorda', t: 1.3, scale: 2 }],
	['trama fina · plana', { scene: 'trama-fina', t: 1.3 }],
	['tinta 600 · forward', { scene: 'tinta-600', t: 1.3, type: 'forward', camera: { x: 0, y: 0, z: 300, rotation: 0 } }],
];

const browser = await chromium.launch({ args: ['--disable-gpu'] });
const run = async (url, withOn) => {
	const page = await (await browser.newContext({ viewport: { width: 1366, height: 1024 } })).newPage();
	page.on('pageerror', e => console.error('page error:', e.message));
	await page.goto(url, { waitUntil: 'load' });
	await page.waitForTimeout(1500);
	for (const src of ['/tools/draw-stress/harness/pixcheck.js', '/tools/draw-stress/harness/pixcheck2.js', '/tools/draw-stress/harness/flatcheck.js', '/tools/living-ink/harness.js']) {
		await page.addScriptTag({ url: src });
	}
	const out = {};
	const take = (prefix, summary) => { for (const [k, v] of Object.entries(summary)) if (v && v.hash) out[`${prefix} · ${k}`] = v.hash; };
	take('draw', (await page.evaluate(() => window.__pixcheck('before'))).cases);
	take('cinema2', await page.evaluate(() => window.__pixcheck2('before')));
	take('cinema', await page.evaluate(() => window.__cinemaHash('before')));
	for (const [name, o] of INK) {
		out[`off · ${name}`] = await page.evaluate(o => window.__inkHash({ ...o, on: false }), o);
		if (withOn) out[`ON · ${name}`] = await page.evaluate(o => window.__inkHash({ ...o, on: true }), o);
	}
	await page.context().close();
	return out;
};

const before = await run(baseUrl, false);
const after = await run(newUrl, true);
await browser.close();

let bad = 0, same = 0, blind = 0;
for (const [k, h] of Object.entries(before)) {
	const ok = after[k] === h;
	ok ? same++ : bad++;
	console.log(`${ok ? 'igual   ' : 'DISTINTO'}  ${k}  ${h}${ok ? '' : ` -> ${after[k]}`}`);
}
for (const [name] of INK) {
	const moved = after[`ON · ${name}`] !== after[`off · ${name}`];
	if (!moved) blind++;
	console.log(`${moved ? 'cambia  ' : 'NO CAMBIA'}  encendido · ${name}`);
}
console.log(`\n${same} casos iguales, ${bad} distintos; con el efecto encendido ${INK.length - blind} de ${INK.length} cambian.`);
process.exit(bad ? 1 : 0);
