// The canvas core: two builds paint and answer the same. The same states, gestures and exports on both, with the browser's
// clock held, and every pixel of the canvas compared after every event (README.md).
//
//   node tools/core-check/generate.mjs
//   node tools/core-check/same.mjs before=<dir> --save ref.json       plays everything once and writes down what it saw
//   node tools/core-check/same.mjs after=<dir> --against ref.json     plays the new build and compares
//   node tools/core-check/same.mjs before=<dir> after=<dir>           both, side by side
//   [--only draw,cinema,gestures,exports] [--match <text>] [--jobs 8] [--all] [--strokes] [--no-dots] [--compat] [--no-smoothing]
//
// `--no-dots`: the drawings without the taps of Fluido, which before utils/brushTap.ts were kept and not painted.
// `--no-smoothing`: the Suavizado of the Pincel off in every mode. A stroke drawn there still is not the one of v3.44.0 or before.
//
// While Cine's camera moves the live view is pictures of the layers (canvas/movingPictures.ts): `--strokes` compares the strokes.
// `--compat`: Chromium blurs as Safari does (canvas/blurCompat.ts).
//
// The same build against its own reference must come out identical: that is the control.
// Without GPU: the accelerated raster is not repeatable from one page to the next.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, versionsFrom } from '../cinema-perf/app.mjs';
import { CINEMA_STATES, DRAW_STATES, GESTURES } from './scripts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const versions = versionsFrom(process.argv);
const only = arg('--only', 'draw,cinema,gestures,exports').split(','), match = arg('--match', '');
const against = arg('--against') ? JSON.parse(readFileSync(arg('--against'), 'utf8')) : null, saved = {};
const START = new Date('2026-01-01T10:00:00Z').getTime();
const isDot = ({ brushMode, isEraser, originalPoints: o }) => brushMode === 'tapered' && !isEraser && o?.length >= 2 && Math.hypot(o[0].x - o.at(-1).x, o[0].y - o.at(-1).y) < 0.15;
const drawing = name => {
	const d = JSON.parse(readFileSync(join(here, 'out', `${name}.dior`), 'utf8'));
	return process.argv.includes('--no-dots') ? { ...d, shapes: d.shapes.filter(s => !isDot(s)) } : d;
};
if (!existsSync(join(here, 'out', 'nucleo-todo.dior'))) { console.error('first: node tools/core-check/generate.mjs'); process.exit(2); }

const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
// The bundled Chromium has no H.264 encoder: the video goes through the installed Chrome, with a throwaway profile.
let chrome = null;
const withVideo = async () => (chrome ??= chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] }));

async function open(url, { held = true, scene = 'nucleo-todo', video = false } = {}) {
	const context = await (video ? await withVideo() : browser).newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block', hasTouch: true });
	const page = await context.newPage();
	page.setDefaultTimeout(60_000);
	const log = [];
	page.on('pageerror', e => log.push(['page error', e.message]));
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	if (held) await page.clock.install({ time: START });
	await page.addInitScript(compat => {
		if (compat) localStorage.setItem('diorame-force-blur-compat', 'true');
		localStorage.setItem('diorame-language', 'es');
		localStorage.setItem('diorame-onboarding-seen', 'true');
		localStorage.setItem('diorame-tour-seen', 'true');
		for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) { Reflect.deleteProperty(Window.prototype, picker); Reflect.deleteProperty(window, picker); }
		// The same chance on both, and a pointer made by hand cannot be captured.
		let seed = 7;
		Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
		let id = 0;
		crypto.randomUUID = () => `00000000-0000-4000-8000-${String(id++).padStart(12, '0')}`;
		Element.prototype.setPointerCapture = () => {};
		Element.prototype.releasePointerCapture = () => {};
	}, process.argv.includes('--compat'));
	if (process.argv.includes('--no-smoothing')) await page.addInitScript(() => { for (const mode of ['uniform', 'tapered', 'ink', 'cleanInk']) localStorage.setItem(`diorame-brush-smoothing-${mode}`, 'false'); });
	await page.addInitScript({ path: join(here, 'page.js') });
	await page.addInitScript({ path: join(here, 'catch.js') });
	await page.goto(`${url}${process.argv.includes('--strokes') ? '?pictures=0' : ''}`, { waitUntil: 'load' });
	await page.waitForSelector('[data-drawing-canvas]');
	await page.waitForTimeout(300);
	if (held) await page.clock.pauseAt(START + 600_000);
	const tick = async ms => { if (held) await page.clock.runFor(ms); else await page.waitForTimeout(ms); };
	const act = (...actions) => page.evaluate(a => window.__core.do(...a), actions);
	const look = async what => log.push([what, await page.evaluate(() => window.__core.look())]);
	await act({ type: 'TOGGLE_WELCOME_MODAL' }, { type: 'LOAD_PROJECT', payload: drawing(scene) });
	await tick(400);
	// Pictures and fonts come in their own time.
	await page.waitForTimeout(700);
	await page.evaluate(() => document.fonts.ready.then(() => 0));
	await tick(1200);
	return { page, log, tick, act, look, say: (what, value) => log.push([what, value]), close: () => context.close() };
}

/** Effects with a picture of their own (Grunge, 13 MB) or shaders: they arrive in their own time when first asked for. */
const LATE = ['riso', 'grunge', 'pixelArt', 'superRiso'];
/** Asks for the late effects of a list and stays until each is seen, on a view that stands still. Then the clock goes on from the same instant for everybody. */
async function warmUp(app, list) {
	const { page, act, tick } = app;
	const names = LATE.filter(fx => list.some(([, actions]) => actions.some(a => a.type === 'TOGGLE_FX' && a.payload === fx)));
	if (!names.length) return;
	const speed = await page.evaluate(() => window.__core.state.cinematicSpeed);
	await act({ type: 'SET_CINEMATIC_TYPE', payload: 'flat' }, { type: 'SET_CINEMATIC_SPEED', payload: 0 });
	await tick(100);
	for (const fx of names) {
		const plain = await page.evaluate(() => window.__core.picture());
		await act({ type: 'TOGGLE_FX', payload: fx });
		for (const t0 = Date.now(); ;) {
			await tick(32);
			await page.waitForTimeout(60);
			if (await page.evaluate(p => window.__core.pending() === 0 && window.__core.picture() !== p, plain)) break;
			if (Date.now() - t0 > 60_000) throw new Error(`${fx} never came`);
		}
		await act({ type: 'TOGGLE_FX', payload: fx });
		await tick(100);
	}
	await act({ type: 'SET_CINEMATIC_SPEED', payload: speed });
	await page.clock.pauseAt(START + 900_000);
}

async function states(app, list) {
	await warmUp(app, list);
	for (const [name, actions, looks = [48]] of list) {
		if (actions.length) await app.act(...actions);
		for (const [i, ms] of looks.entries()) { await app.tick(ms); await app.look(`${name}${looks.length > 1 ? ` · ${i + 1}` : ''}`); }
	}
}

const corner = page => page.evaluate(() => {
	const s = window.__core.state, z = s.currentLayerIndex * -150 || 0;
	const points = s.shapes.filter(sh => sh.zIndex === z).flatMap(sh => sh.points);
	const x = points.map(p => p.x * s.drawingZoom + s.drawingPan.x), y = points.map(p => p.y * s.drawingZoom + s.drawingPan.y);
	const min = a => a.reduce((m, v) => Math.min(m, v)), max = a => a.reduce((m, v) => Math.max(m, v));
	const box = { l: min(x), t: min(y), r: max(x), b: max(y) };
	return { br: [box.r, box.b], r: [box.r, (box.t + box.b) / 2], rotate: [(box.l + box.r) / 2, box.t - 120] };
});

async function gesture(app, steps) {
	let i = 0;
	const send = async (e, what) => { await app.page.evaluate(e => window.__core.fire(e), e); await app.tick(16); await app.look(`${++i} ${what}`); };
	for (const step of steps) {
		if (step.do) { await app.act(step.do); await app.tick(32); await app.look(`${++i} ${step.do.type}`); }
		else if (step.wait) { await app.tick(step.wait); await app.look(`${++i} after ${step.wait} ms`); }
		else if (step.corner) {
			const from = (await corner(app.page))[step.corner], path = step.by.map(([dx, dy]) => [from[0] + dx, from[1] + dy]);
			for (const [k, at] of path.entries()) await send({ type: k ? 'pointermove' : 'pointerdown', at, shift: step.shift }, `${step.corner} handle`);
			if (step.escape) await send({ type: 'keydown', code: 'Escape', key: 'Escape' }, 'Escape');
			await send({ type: 'pointerup', at: path[path.length - 1], shift: step.shift }, `${step.corner} handle, up`);
			await app.tick(100);
		} else await send(step, `${step.type}${step.by ? ` ${step.by}` : ''}`);
	}
	await app.tick(700);
	await app.look('at rest');
	app.say('the drawing it leaves', await app.page.evaluate(() => window.__core.drawing()));
}

/** Asks for an export and waits for its file. */
async function exported(app, what, ask, { frames = false, text = false } = {}) {
	const before = await app.page.evaluate(reads => { const X = window.__caught; X.frames = []; X.reads = reads; return X.files; }, frames === 'reads');
	await ask();
	await app.page.waitForFunction(n => window.__caught.files > n && !window.__core.state.exportRequest, before, { timeout: 100_000, polling: 100 });
	if (frames) { const f = await app.page.evaluate(() => { window.__caught.reads = false; return window.__caught.frames; }); app.say(`${what}: ${f.length} frames`, f.join(' ')); }
	else app.say(what, text ? await app.page.evaluate(async () => { const s = await window.__caught.text(); return `${s.length} letters ${window.__core.text(s)}`; }) : await app.page.evaluate(() => window.__caught.bytes()));
	await app.page.waitForTimeout(150);
}
const request = (app, kind) => () => app.act({ type: 'REQUEST_EXPORT', payload: kind });
const menu = (app, ...texts) => async () => {
	await app.page.getByRole('button', { name: 'Exportar', exact: true }).click();
	for (const text of texts) { await app.page.getByText(text, { exact: true }).first().click(); await app.page.waitForTimeout(/ídeo/.test(text) ? 1500 : 250); }
};
const A = (type, payload) => (payload === undefined ? { type } : { type, payload });
const FX = (...names) => names.map(n => A('TOGGLE_FX', n));

const jobs = [];
const job = (group, name, options, play) => { if (only.includes(group) && `${group} · ${name}`.includes(match)) jobs.push({ name: `${group} · ${name}`, options, play }); };
job('draw', 'states', {}, app => states(app, DRAW_STATES));
for (const [name, list] of Object.entries(CINEMA_STATES)) job('cinema', name, {}, async app => { await app.act(A('SET_MODE', 'cinematic')); await app.tick(100); await states(app, list); });
for (const [name, steps] of Object.entries(GESTURES)) job('gestures', name, {}, app => gesture(app, steps));
job('exports', 'Dibujar', { held: false }, async app => {
	await exported(app, 'PNG', request(app, 'png'));
	await exported(app, 'PNG, high quality', menu(app, 'Captura', 'Alta calidad', 'Exportar PNG'));
	await exported(app, 'SVG', request(app, 'svg'), { text: true });
	await app.act(A('SET_DRAWING_ZOOM', { zoom: 1.6, pan: { x: 80, y: -30 } }), A('TOGGLE_DARK_MODE'));
	await exported(app, 'PNG, dark and zoomed', request(app, 'png'));
});
job('exports', 'animation', { held: false }, async app => {
	await app.act(A('TOGGLE_ANIMATION_MODE'));
	await exported(app, 'PNG sequence', request(app, 'png-sequence'), { frames: 'reads' });
	await exported(app, 'GIF', request(app, 'gif'), { frames: 'reads' });
	await app.act(A('SET_MODE', 'cinematic'), A('SET_CINEMATIC_TYPE', 'flat'), ...FX('livingInk', 'wiggle', 'grain'));
	await app.page.waitForTimeout(500);
	await exported(app, 'GIF, Cine with effects', request(app, 'gif'), { frames: 'reads' });
});
// The PNG at screen resolution copies the live canvas: what it held at that instant, whatever it was painted with (canvas/movingPictures.ts).
job('exports', 'Cine on the move', {}, async app => {
	for (const camera of ['arc', 'zoom', 'storytelling']) {
		await app.act(A('SET_MODE', 'cinematic'), A('SET_CINEMATIC_TYPE', camera));
		await app.tick(500);
		await exported(app, `PNG, ${camera}`, request(app, 'png'));
		await app.tick(100);
	}
});
for (const [name, actions] of Object.entries({
	'Arco': [A('SET_CINEMATIC_TYPE', 'arc')],
	'Narrativa, Tinta viva and wiggle': [A('SET_CINEMATIC_TYPE', 'storytelling'), ...FX('livingInk', 'wiggle')],
	'Grúa with effects': [A('SET_CINEMATIC_TYPE', 'crane'), ...FX('grain', 'fog', 'dof', 'glow', 'distortion', 'particles')],
})) job('exports', `video · ${name}`, { held: false, video: true }, async app => {
	await app.page.evaluate(() => localStorage.setItem('diorame-video-prefs', JSON.stringify({ duration: 5, tour: false, loops: 1, start: 'start', fps: 30, long: 1280, quality: 'standard', factor: 2 })));
	await app.act(A('SET_MODE', 'cinematic'), ...actions);
	await app.page.waitForTimeout(1000);
	await exported(app, 'video', menu(app, 'Vídeo', 'Exportar vídeo'), { frames: true });
});
job('exports', 'timelapse', { held: false, video: true }, async app => { await exported(app, 'timelapse', menu(app, 'Timelapse (vídeo)', 'Exportar vídeo'), { frames: true }); });

const names = against ? ['reference', versions[0][0]] : [versions[0][0], versions[1]?.[0] ?? versions[0][0]];
const served = await Promise.all(versions.map(([, dir]) => serve(dir)));
let bad = 0, looked = 0;
const t0 = Date.now();
async function compare({ name, options, play }) {
	const logs = await Promise.all(served.map(async s => {
		let app;
		try { app = await open(s.url, options); await play(app); } catch (e) { (app?.log ?? []).push(['stopped', String(e).slice(0, 300)]); }
		const log = app?.log ?? [['stopped', 'the page did not open']];
		await app?.close();
		return log;
	}));
	const [a, b] = against ? [against[name] ?? [], logs[0]] : [logs[0], logs[1] ?? logs[0]];
	saved[name] = a;
	const apart = [];
	for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i]?.[0] !== b[i]?.[0] || a[i]?.[1] !== b[i]?.[1]) apart.push([a[i], b[i]]);
	const broken = [...a, ...b].filter(([what]) => what === 'stopped' || what === 'page error');
	const seen = new Set(a.map(([, v]) => String(v).split(' ')[0])).size;
	looked += a.length;
	if (apart.length || broken.length) bad++;
	console.log(`${apart.length || broken.length ? '≠' : '='}  ${name}: ${a.length - apart.length} of ${a.length} identical (${seen} different pictures)`);
	for (const [x, y] of apart.slice(0, process.argv.includes('--all') ? Infinity : 3)) console.log(`     ${x?.[0] ?? y?.[0]}\n       ${names[0]}: ${String(x?.[1]).slice(0, 220)}\n       ${names[1]}: ${String(y?.[1]).slice(0, 220)}`);
	for (const [what, value] of broken.slice(0, 4)) console.log(`     ${what}: ${value}`);
}
// The long ones first, so that none is left alone at the end.
const long = j => (/video/.test(j.name) ? 2 : /exports|cinema/.test(j.name) ? 1 : 0);
const queue = [...jobs].sort((x, y) => long(y) - long(x));
await Promise.all(Array.from({ length: +arg('--jobs', 8) }, async () => { for (let j; (j = queue.shift());) await compare(j); }));
await browser.close();
await (await chrome)?.close();
served.forEach(s => s.server.close());
if (arg('--save')) writeFileSync(arg('--save'), JSON.stringify(saved));
console.log(`\n${looked} looks at each build in ${Math.round((Date.now() - t0) / 1000)} s; ${bad ? `${bad} of ${jobs.length} parts differ` : `all ${jobs.length} parts identical`}`);
process.exitCode = bad ? 1 : 0;
