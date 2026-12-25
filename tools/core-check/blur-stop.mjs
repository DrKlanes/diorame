// Glow and DoF when the view stops (docs/efectos-ipad.md): the same frame made of the kept blurs and made as at rest, compared.
//
//   node tools/core-check/blur-stop.mjs <build dir> [--engine webkit|chromium] [--compat] [--scenes seis,ejemplo] [--cameras flat,arc,crane,truck]
//        [--fx none,glow,dof,both] [--state '<json of actions>'] [--dark] [--ipad] [--shots <dir>] [--changes]
//
// `none` is the jump of the pictures alone, without effects: what the blurs are to be compared with.
import { chromium, webkit } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GPU, serve } from '../cinema-perf/app.mjs';
import { FX, openTimed } from './blur.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes(k), list = (k, d) => arg(k, d).split(',');
const dir = process.argv[2], shots = arg('--shots'), extra = JSON.parse(arg('--state', '[]'));
const site = await serve(dir), browser = await (arg('--engine', 'webkit') === 'webkit' ? webkit.launch() : chromium.launch({ args: GPU }));
// The drawing the app opens with, without the effects it carries.
const example = () => { const d = JSON.parse(readFileSync(join(dir, 'examples', 'diorame_onboarding.dior'), 'utf8')); return { ...d, postProcessingEnabled: Object.fromEntries(Object.keys(d.postProcessingEnabled ?? {}).map(k => [k, false])) }; };
const sceneOf = name => name === 'ejemplo' ? example() : name;

const fx = (fx, value) => ['SET_FX_INTENSITY', { fx, value }];
const STROKE = { id: 'one-more', type: 'stroke', color: '#d01030', zIndex: 0, brushMode: 'ink', brushThickness: 90, points: Array.from({ length: 40 }, (_, i) => ({ x: -500 + i * 25, y: 260 * Math.sin(i / 5) })) };
const CHANGES = [
	['glow stronger', [fx('glow', 1)]], ['glow softer', [fx('glow', 0.2)]], ['DoF stronger', [fx('dof', 1)]], ['focus on another plane', [fx('focusDist', 2600)]],
	['fog on', [['TOGGLE_FX', 'fog']]], ['fog off', [['TOGGLE_FX', 'fog']]], ['dark', [['TOGGLE_DARK_MODE']]], ['light', [['TOGGLE_DARK_MODE']]],
	['a stroke more', [['ADD_SHAPE', STROKE]]], ['undo', [['UNDO']]], ['redo', [['REDO']]], ['a layer hidden', [['TOGGLE_LAYER_VISIBILITY', 1]]], ['lens', [['SET_FOCAL_LENGTH', 1500]]],
	['DoF off', [['TOGGLE_FX', 'dof']]], ['DoF on', [['TOGGLE_FX', 'dof']]], ['all effects off', [['TOGGLE_FX', 'dof'], ['TOGGLE_FX', 'glow']]],
];

async function one(scene, camera, fx) {
	const { context, page, tell } = await openTimed(browser, site.url, sceneOf(scene), { compat: has('--compat'), ipad: has('--ipad') });
	if (has('--dark')) await tell(['TOGGLE_DARK_MODE']);
	await tell(['SET_CINEMATIC_TYPE', camera], ['SET_CINEMATIC_SPEED', 1], ...FX[fx].map(f => ['TOGGLE_FX', f]), ...extra);
	await page.waitForTimeout(1500);
	await tell(['SET_CINEMATIC_SPEED', 0]);
	const settled = () => page.evaluate(async () => { for (let i = 0; i < 6; i++) { window.dispatchEvent(new PointerEvent('pointermove')); await new Promise(r => requestAnimationFrame(r)); } });
	const keep = name => page.evaluate(name => { const c = window.__core.canvas(), k = (window.__kept ??= {})[name] = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); }, name);
	const compare = () => page.evaluate(() => {
		const { soft, sharp, rest } = window.__kept, read = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
		const a = read(soft), b = read(sharp), r = read(rest), n = a.length / 4, w = soft.width, h = soft.height;
		const sheet = document.createElement('canvas'), ctx = sheet.getContext('2d'), diff = ctx.createImageData(w, h);
		let sum = 0, over8 = 0, over24 = 0, max = 0, same = true;
		for (let i = 0; i < a.length; i += 4) {
			let v = 0;
			for (let c = 0; c < 3; c++) { const e = Math.abs(a[i + c] - b[i + c]); if (e > v) v = e; diff.data[i + c] = e * 8; if (r[i + c] !== b[i + c]) same = false; }
			diff.data[i + 3] = 255;
			sum += v; if (v > 8) over8++; if (v > 24) over24++; if (v > max) max = v;
		}
		sheet.width = w * 3; sheet.height = h;
		ctx.drawImage(soft, 0, 0); ctx.drawImage(sharp, w, 0); ctx.putImageData(diff, w * 2, 0);
		return { mean: sum / n, over8: 100 * over8 / n, over24: 100 * over24 / n, max, same, png: sheet.toDataURL('image/png') };
	});
	const hold = async on => { await page.evaluate(on => { const p = window.__pictures; p.on = on; p.hold = on; }, on); await settled(); };
	await page.waitForTimeout(1500);
	await settled();
	await keep('rest');
	await hold(true);
	const before = await page.evaluate(() => window.__pictures.stats.blurred);
	await settled();
	const laid = await page.evaluate(() => window.__pictures.stats.blurred) - before;
	await keep('soft');
	await hold(false);
	await keep('sharp');
	const d = await compare();
	if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, `${scene}-${camera}-${fx}${has('--dark') ? '-dark' : ''}.png`), Buffer.from(d.png.split(',')[1], 'base64')); }
	const after = [];
	// A change while the view is made of kept blurs: the very next frame, against the same one as at rest. An old image would be far from it.
	if (has('--changes')) for (const [name, actions] of CHANGES) {
		await hold(true);
		await keep('rest');
		await tell(...actions);
		await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
		await keep('soft');
		await hold(false);
		await keep('sharp');
		const now = await compare(), changed = await page.evaluate(() => { const [a, b] = ['rest', 'sharp'].map(k => { const c = window.__kept[k]; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }); let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length * 4 / 3; });
		after.push(`\n   ${name.padEnd(26)} changed the frame by ${changed.toFixed(2)} · the next moving frame is ${now.mean.toFixed(2)} from the one at rest`);
	}
	await context.close();
	return `${scene.padEnd(8)} ${camera.padEnd(6)} ${fx.padEnd(5)} mean ${d.mean.toFixed(2)} of 255 · over 8: ${d.over8.toFixed(2)} % · over 24: ${d.over24.toFixed(2)} % · most ${d.max} · blurs from pictures ${laid} · at rest ${d.same ? 'exact' : 'NOT THE SAME'}${after.join('')}`;
}

const jobs = list('--scenes', 'seis').flatMap(s => list('--cameras', 'flat,arc,crane,truck').flatMap(c => list('--fx', 'none,glow,dof,both').map(f => [s, c, f])));
const out = [];
await Promise.all(Array.from({ length: 4 }, async (_, k) => { for (let i = k; i < jobs.length; i += 4) out[i] = await one(...jobs[i]); }));
console.log(out.join('\n'));
await browser.close();
site.server.close();
