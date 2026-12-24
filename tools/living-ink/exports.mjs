// «Tinta viva» in what CINEMA exports (docs/tinta-viva.md, phase 3): the real exports, asked for through the UI.
//
//   node tools/living-ink/exports.mjs <newUrl> [--base <baseUrl>] [--only video,gif,seq,png] [--out dir]
//
// A throwaway profile of the installed Chrome (the bundled Chromium has no H.264 encoder), headless and WITHOUT GPU:
// the accelerated raster is not repeatable between page loads. Nothing is downloaded: the file is caught in the page
// (createObjectURL) and the anchor click is a no-op. Every frame is read where the export hands it over: the canvas
// given to the video encoder, the getImageData of each GIF / PNG-sequence frame, the canvas of the PNG at toBlob.
//
// What it says, per route (video 5 s at 30 fps, GIF and PNG sequence of the flipbook, PNG of the flat view):
//   - twice in a row in the same page, the effect on: the same frames (same frame, same result);
//   - the effect on against off: the frames differ (the route carries the effect);
//   - with --base, the effect off on both servers: the same frames (off = the app of before);
//   - video, camera still: the step from the last frame to the first against the steps in between (the loop closes),
//     continuous and at 12 a second;
//   - PNG: how far it is from the live canvas at that instant, against a capture a moment later.
// Scenes: node tools/living-ink/generate.mjs.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const newUrl = args[0], baseUrl = flag('--base', null), outDir = flag('--out', null);
const only = flag('--only', 'video,gif,seq,png').split(',');
if (!newUrl) { console.error('usage: node tools/living-ink/exports.mjs <newUrl> [--base <baseUrl>]'); process.exit(2); }

const here = path.dirname(fileURLToPath(import.meta.url));
const scene = (name, on, rate = 12) => {
	const d = JSON.parse(fs.readFileSync(path.join(here, 'out', `${name}.dior`), 'utf8'));
	return { ...d, fxMasterEnabled: true, postProcessingEnabled: { livingInk: on }, postProcessing: { livingInk: 1.9, livingInkMark: 0.65, livingInkRate: rate } };
};

function hooks(prefs) {
	localStorage.setItem('diorame-language', 'es');
	localStorage.setItem('diorame-onboarding-seen', 'true');
	localStorage.setItem('diorame-tour-seen', 'true');
	localStorage.setItem('diorame-video-prefs', prefs);
	for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) {
		Reflect.deleteProperty(Window.prototype, picker);
		Reflect.deleteProperty(window, picker);
	}
	const X = (window.__ex = { files: 0, frames: [], first: null, prev: null, png: null, keep: [], kept: [] });
	const read = CanvasRenderingContext2D.prototype.getImageData;
	const fnv = (d) => { let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
	// Mean step of the colour channels between two frames (0–255), and the share of pixels that change at all.
	const apart = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d) { s += d; n++; } } return { mean: s / (a.length / 4 * 3), share: n / (a.length / 4) }; };
	const frame = (px, w, h) => {
		const i = X.frames.length;
		X.frames.push({ hash: fnv(px), prev: X.prev ? apart(px, X.prev).mean : null, first: X.first ? apart(px, X.first).mean : null });
		if (!X.first) X.first = px.slice();
		X.prev = px.slice();
		if (X.keep.includes(i)) X.kept.push({ i, w, h, px: px.slice() });
	};
	let side = null, sx = null;
	const pixels = (canvas, w = canvas.width, h = canvas.height) => {
		if (!side) { side = document.createElement('canvas'); sx = side.getContext('2d', { willReadFrequently: true }); }
		if (side.width !== w || side.height !== h) { side.width = w; side.height = h; }
		sx.globalCompositeOperation = 'copy';
		sx.drawImage(canvas, 0, 0);
		return read.call(sx, 0, 0, w, h).data;
	};
	URL.createObjectURL = ((orig) => (o) => { if (o instanceof Blob && !/javascript|css/.test(o.type)) X.files++; return orig(o); })(URL.createObjectURL);
	HTMLAnchorElement.prototype.click = function () {};
	// GIF and PNG sequence: one full read per frame.
	CanvasRenderingContext2D.prototype.getImageData = function (...a) {
		const r = read.apply(this, a);
		if (X.reads && a[2] * a[3] > 200000) frame(r.data, a[2], a[3]);
		return r;
	};
	// Video: the canvas handed to the encoder.
	const VF = window.VideoFrame;
	window.VideoFrame = function (src, init) {
		if (src instanceof HTMLCanvasElement) frame(pixels(src), src.width, src.height);
		return new VF(src, init);
	};
	window.VideoFrame.prototype = VF.prototype;
	// PNG: its canvas, and the live canvas of that same instant (the render is synchronous: the view has not repainted).
	const toBlob = HTMLCanvasElement.prototype.toBlob;
	HTMLCanvasElement.prototype.toBlob = function (...a) {
		const live = document.querySelector('canvas');
		const w = Math.min(this.width, live.width), h = Math.min(this.height, live.height);
		const mine = pixels(this, w, h).slice(), seen = pixels(live, w, h).slice();
		X.png = { hash: fnv(mine), w: this.width, h: this.height, live: [live.width, live.height], fromLive: apart(mine, seen), fromLast: X.lastPng ? apart(mine, X.lastPng) : null };
		X.lastPng = mine;
		return toBlob.apply(this, a);
	};
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const PREFS = JSON.stringify({ duration: 5, loops: 1, start: 'start', fps: 30, long: 1280, quality: 'standard', factor: 2 });

async function open(url) {
	const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })).newPage();
	page.on('pageerror', e => console.error('page error:', e.message));
	page.on('dialog', d => void d.accept());
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(hooks, PREFS);
	await page.goto(url, { waitUntil: 'load' });
	const button = (name) => page.getByRole('button', { name, exact: true });
	const inReach = () => page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS');
	return {
		page, button,
		async load(dior) {
			await button('Cargar archivo').click();
			const chooser = page.waitForEvent('filechooser');
			await button('Abrir archivo…').click();
			await (await chooser).setFiles({ name: 'escena.dior', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(dior)) });
			await inReach();
			await page.waitForTimeout(600);
		},
		/** Opens «Exportar», takes `steps` (texts to click, the last one the export itself) and waits for the file. */
		async export_(steps, { reads = false, keep = [] } = {}) {
			await page.evaluate(([reads, keep]) => { const X = window.__ex; X.frames = []; X.first = X.prev = null; X.png = null; X.reads = reads; X.keep = keep; X.kept = []; }, [reads, keep]);
			const before = await page.evaluate(() => window.__ex.files);
			await button('Exportar').click();
			for (const s of steps) { await page.getByText(s, { exact: true }).first().click(); await page.waitForTimeout(s === 'Vídeo' ? 1500 : 250); }
			await page.waitForFunction(n => window.__ex.files > n, before, { timeout: 600_000, polling: 200 });
			await page.waitForTimeout(400);
			const got = await page.evaluate(() => { const X = window.__ex; X.reads = false; return { frames: X.frames, png: X.png }; });
			if (outDir && keep.length) {
				fs.mkdirSync(outDir, { recursive: true });
				const n = await page.evaluate(() => window.__ex.kept.length);
				for (let k = 0; k < n; k++) {
					const url = await page.evaluate((k) => { const f = window.__ex.kept[k]; const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(new ImageData(f.px, f.w, f.h), 0, 0); return [f.i, c.toDataURL('image/png')]; }, k);
					fs.writeFileSync(path.join(outDir, `${keep.label ?? 'frame'}-${String(url[0]).padStart(3, '0')}.png`), Buffer.from(url[1].split(',')[1], 'base64'));
				}
			}
			return got;
		},
		close: () => page.context().close(),
	};
}

const hashes = (r) => r.frames.map(f => f.hash).join(' ');
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const n3 = (v) => v.toFixed(3);
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'bien' : 'MAL '}  ${text}`); };

const ROUTES = {
	video: { name: 'vídeo', steps: ['Vídeo', 'Exportar vídeo'], anim: false, opts: {} },
	gif: { name: 'GIF', steps: ['GIF', '100%'], anim: true, opts: { reads: true } },
	seq: { name: 'secuencia PNG', steps: ['Secuencia PNG'], anim: true, opts: { reads: true } },
};

/** The frames of each route for a scene, on one page: [first run, second run] per route. */
async function run(url, dior, twice, label) {
	const out = {};
	for (const anim of [false, true]) {
		const routes = Object.entries(ROUTES).filter(([k, r]) => r.anim === anim && only.includes(k));
		if (!routes.length) continue;
		const app = await open(url);
		await app.load(dior);
		if (anim) await app.button('Modo animación').click();
		await app.button('Cine').click();
		await app.page.waitForTimeout(1500);
		for (const [k, r] of routes) {
			const keep = Object.assign(k === 'video' && label ? [0, 1, 75, 148, 149] : [], { label: `${label}-${k}` });
			out[k] = [await app.export_(r.steps, { ...r.opts, keep })];
			if (twice) out[k].push(await app.export_(r.steps, r.opts));
		}
		await app.close();
	}
	return out;
}

const on = await run(newUrl, scene('tinta-gorda', true, 0), true, 'continua');
const off = await run(newUrl, scene('tinta-gorda', false), false);
for (const [k, r] of Object.entries(ROUTES)) {
	if (!on[k]) continue;
	const [a, b] = on[k];
	say(a.frames.length > 0 && hashes(a) === hashes(b), `${r.name}: dos exportaciones seguidas, los mismos ${a.frames.length} fotogramas`);
	const differ = a.frames.filter((f, i) => f.hash !== off[k][0].frames[i]?.hash).length;
	say(differ > 0, `${r.name}: encendido frente a apagado, ${differ} de ${a.frames.length} fotogramas distintos`);
}
if (baseUrl) {
	const base = await run(baseUrl, scene('tinta-gorda', false), false);
	for (const [k, r] of Object.entries(ROUTES)) if (off[k]) say(base[k][0].frames.length > 0 && hashes(base[k][0]) === hashes(off[k][0]), `${r.name}: apagado, los mismos ${off[k][0].frames.length} fotogramas que la rama de partida`);
}

// The loop: the step from the last frame back to the first is one more step, not a jump.
const loop = (r, title) => {
	const f = r.frames, steps = f.slice(1).map(x => x.prev).filter(v => v > 0);
	const wrap = f[f.length - 1].first, far = Math.max(...f.slice(1).map(x => x.first)), typical = med(steps);
	const distinct = new Set(f.map(x => x.hash)).size;
	say(wrap <= Math.max(...steps) * 1.05, `${title}: ${f.length} fotogramas, ${distinct} distintos · paso normal ${n3(typical)} (de ${n3(Math.min(...steps))} a ${n3(Math.max(...steps))}) · del último al primero ${n3(wrap)} · dos fotogramas lejanos ${n3(far)}`);
};
if (on.video) {
	loop(on.video[0], 'bucle del vídeo, Continua');
	const at12 = await run(newUrl, scene('tinta-gorda', true, 12), false, 'a12');
	loop(at12.video[0], 'bucle del vídeo, a 12 por segundo');
}

// The PNG of the flat view (a re-render) against the canvas on screen at that instant.
if (only.includes('png')) {
	const app = await open(newUrl);
	await app.load(scene('tinta-gorda', true, 4));
	await app.button('Cine').click();
	await app.page.waitForTimeout(1500);
	const one = (await app.export_(['Captura', 'Exportar PNG'])).png;
	await app.page.waitForTimeout(700);
	const two = (await app.export_(['Captura', 'Exportar PNG'])).png;
	say(one.fromLive.mean < two.fromLast.mean / 4, `PNG de «Plana» (${one.w} × ${one.h}): a ${n3(one.fromLive.mean)} del lienzo en pantalla en ese instante (${(one.fromLive.share * 100).toFixed(2)} % de los píxeles); una captura 0,7 s después queda a ${n3(two.fromLast.mean)} de la primera`);
	await app.close();
}

await browser.close();
console.log(bad ? `\n${bad} comprobaciones MAL.` : '\nTodo bien.');
process.exit(bad ? 1 : 0);
