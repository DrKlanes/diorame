// CINEMA: two builds do the same with the camera. The same gestures and sliders on both, with the browser's clock held,
// and everything they leave behind compared byte by byte.
//
//   node tools/cinema-perf/same.mjs before=<dir> after=<dir> [--scenes example,<file.dior>] [--all] [--out <dir>]
//
// Compared at every stop: the canvas, the whole screen (the panels say what the state says), the `.dior` saved, the
// autosave (what it writes and how long after the last step), undo and redo, the PNG exported and the diorama.
// Two copies of the same build must come out identical: that is the control (before=<dir> after=<the same dir>).
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { GPU, openApp, serve, versionsFrom } from './app.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const versions = versionsFrom(process.argv);
const scenes = arg('--scenes', 'example').split(',');
const hash = data => createHash('sha1').update(data).digest('hex').slice(0, 12);
const out = arg('--out');
const START = new Date('2026-01-01T10:00:00Z').getTime();

const browser = await chromium.launch({ headless: true, args: GPU });

async function run(url, scene) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block', hasTouch: true });
	const page = await context.newPage();
	page.setDefaultTimeout(15_000);
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	page.on('dialog', d => void d.accept());
	await page.clock.install({ time: START });
	await page.addInitScript(() => {
		// The same chance on both, and a pointer made by hand cannot be captured: Órbita asks for it.
		let seed = 7;
		Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
		Element.prototype.setPointerCapture = () => {};
	});
	const button = await openApp(page, url, scene);
	await page.waitForTimeout(1500);
	await page.clock.pauseAt(START + 600_000);

	const log = [];
	const say = (what, value) => { log.push([what, value]); if (process.env.TRACE) console.log(Math.round(performance.now() / 100) / 10, what); };
	const tick = ms => page.clock.runFor(ms);
	/** Something that ends in its own time while the clock is ours: 6 s of it always go by, or the camera would be elsewhere. */
	const until = async promise => {
		let done = false, spent = 0;
		const end = promise.finally(() => { done = true; });
		end.catch(() => {});
		for (; spent < 3000 && !done; spent += 20) { await tick(20); await new Promise(r => setTimeout(r, 10)); }
		const result = await end;
		await tick(6000 - spent);
		return result;
	};
	const look = async what => {
		await tick(400);
		say(`${what} · canvas`, hash(await page.evaluate(() => document.querySelector('[data-drawing-canvas]').toDataURL())));
		// The transitions of the panels go by the browser's own clock: shown as they end.
		const screen = await page.screenshot({ animations: 'disabled' });
		say(`${what} · screen`, screen);
	};
	let named = false;
	const save = async what => {
		const download = page.waitForEvent('download', { timeout: 20_000 });
		await page.keyboard.press('Control+s');
		if (!named) {
			named = true;
			await tick(300);
			const dialog = page.getByRole('dialog');
			if (await dialog.count()) {
				await dialog.getByRole('textbox').fill('igual');
				await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
			}
		}
		const text = (await readFile(await (await until(download)).path())).toString('utf8');
		// The dates are the save's own.
		const { meta, ...rest } = JSON.parse(text);
		say(`${what} · .dior`, hash(JSON.stringify(rest)));
		say(`${what} · .dior, thumbnail and version`, hash(JSON.stringify(Object.entries(meta).filter(([k]) => !/(id|At|date)$/i.test(k)))));
		say(`${what} · camera`, JSON.stringify([rest.pointOfInterest, rest.viewZoomOffset, rest.focalLength, rest.layerSpacingFactor, rest.cinematicSpeed]));
	};
	const autosaved = () => page.evaluate(() => new Promise(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(null); return; }
			// A heavy drawing goes in blocks, under other keys (src/utils/copyStore.ts).
			const store = db.transaction('keyval').objectStore('keyval'), keys = store.getAllKeys(), get = store.getAll();
			get.onsuccess = () => {
				db.close();
				const at = key => get.result[keys.result.indexOf(key)], d = at(keys.result.find(key => /^diorame-(copy|heavy):/.test(key)));
				if (d?.blocks) d.shapes = [...d.blocks.flatMap(at), ...d.shapes];
				resolve(d ? JSON.stringify([d.pointOfInterest, d.viewZoomOffset, d.focalLength, d.layerSpacingFactor, d.cinematicSpeed, d.shapes?.length, d.timestamp ?? d.savedAt ?? null]) : null);
			};
		};
	}));
	/** From the last step: how long until the autosave says something else, and what it says. */
	const autosave = async what => {
		const before = await autosaved();
		for (let ms = 0; ms <= 5000; ms += 100) {
			const now = await autosaved();
			if (now !== before) { say(`${what} · autosave`, `${ms} ms ${now}`); return; }
			await tick(100);
			await new Promise(r => setTimeout(r, 15));
		}
		say(`${what} · autosave`, `nothing new in 5 s: ${before}`);
	};

	// Events made in the page, one per 16 ms of its clock: the same ones, at the same instants, on both builds.
	const fire = (kind, a, b) => page.evaluate(({ kind, a, b }) => {
		const canvas = document.querySelector('[data-drawing-canvas]');
		const pointer = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, clientX: x, clientY: y }));
		const touch = (type, half, dx) => {
			const touches = half === null ? [] : [-1, 1].map((s, i) => new Touch({ identifier: i, target: canvas, clientX: 683 + dx + s * half, clientY: 450 + dx / 2 }));
			canvas.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches: touches }));
		};
		if (kind === 'wheel') canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: a, clientX: 683, clientY: 450 }));
		else if (kind.startsWith('touch')) touch(kind, a, b ?? 0);
		else pointer(kind, a, b);
	}, { kind, a, b });
	const drag = async (dx, dy, steps = 20) => {
		await fire('pointerdown', 683, 490);
		for (let i = 1; i <= steps; i++) { await fire('pointermove', 683 + dx * i / steps, 490 + dy * i / steps); await tick(16); }
		await fire('pointerup', 683 + dx, 490 + dy);
	};
	const pinch = async (from, to, dx, steps = 20) => {
		await fire('touchstart', from, 0);
		for (let i = 1; i <= steps; i++) { await fire('touchmove', from + (to - from) * i / steps, dx * i / steps); await tick(16); }
		await fire('touchend', null);
	};
	const slide = async (name, share, steps = 12) => {
		for (let i = 1; i <= steps; i++) {
			await page.getByRole('slider', { name, exact: true }).evaluate((el, k) => {
				const lo = Number(el.min), hi = Number(el.max), st = Number(el.step), from = el.__from ??= Number(el.value);
				const to = lo + st * Math.round((hi - lo) / st * k.share);
				Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(from + (to - from) * k.at));
				el.dispatchEvent(new Event('input', { bubbles: true }));
				if (k.at === 1) delete el.__from;
			}, { share, at: i / steps });
			await tick(16);
		}
	};

	await button('Cine').click();
	await button('Arco').click();
	await look('Arco');
	await slide('Distancia focal', 0.8);
	await look('focal');
	await autosave('focal, first change');
	await slide('Distancia de la cámara', 0.35);
	await autosave('distance');
	await look('distance');
	await drag(180, -70);
	await autosave('drag');
	await look('drag');
	await pinch(140, 210, 60);
	await autosave('pinch');
	await look('pinch');
	await slide('Separación entre capas', 0.7);
	await slide('Velocidad de la cámara', 0.4);
	await autosave('spacing and speed');
	await look('spacing and speed');
	await fire('wheel', -100); await tick(16); await fire('wheel', -100); await tick(16);
	await autosave('wheel');
	await look('wheel');
	await save('presets');

	// Another preset, the point taken away, the free camera and the flat one.
	await button('Grúa').click();
	await drag(60, 90);
	await look('Grúa');
	await button('Centrar vista').click();
	await look('centred');
	await button('Libre').click(); await tick(400);
	await drag(120, 30);
	await fire('wheel', 100); await tick(16);
	await look('Libre');
	await page.getByRole('button', { name: /^Plana/ }).click();
	await look('Plana');
	await button('Arco').click();
	await slide('Distancia focal', 0.3);

	// Undo and redo with the camera moved in between: a layer moved in «Espacio» is CINEMA's step to cross.
	await page.getByRole('button', { name: /^Espacio/ }).first().click(); await tick(500);
	const layer = page.locator('[data-espacio-layer="1"]');
	if (await layer.count()) { await layer.focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); await tick(100); }
	await drag(70, 20);
	await look('Espacio');
	await page.keyboard.press('Control+z'); await look('undo');
	await page.keyboard.press('Control+Shift+z'); await look('redo');
	await save('after undo and redo');
	await button('Dibujar').click(); await look('Dibujar');
	await button('Cine').click(); await look('back in Cine');

	// The PNG, with the camera a drag has just left. Last but one: the camera waits while it is written, and that takes what it takes.
	await drag(-50, -60);
	await button('Exportar').click(); await tick(300);
	// The toast of the save may lie over the menu.
	await page.getByText('Captura', { exact: true }).dispatchEvent('click'); await tick(300);
	const png = page.waitForEvent('download', { timeout: 20_000 });
	await page.getByText('Resolución de pantalla').dispatchEvent('click');
	say('export · png', hash(await readFile(await (await until(png)).path())));

	await button('Diorama').click();
	await until(page.waitForTimeout(2500));
	say('diorama · screen', await page.screenshot({ animations: 'disabled' }));
	say('errors', JSON.stringify(errors));
	await context.close();
	return log;
}

// The edge of a slanted line of a panel may fall a level or two apart from one time to the next: Chromium's own. The
// canvas is not looked at this way: its pixels are compared one by one.
const SCREEN_LEVELS = 2;
const looker = await browser.newPage();
/** The largest difference between two screenshots, in levels of 255. */
const apart = (a, b) => looker.evaluate(async pngs => {
	const [x, y] = await Promise.all(pngs.map(async base64 => {
		const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
		const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
		ctx.drawImage(image, 0, 0);
		return ctx.getImageData(0, 0, image.width, image.height).data;
	}));
	let most = 0;
	for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - y[i]));
	return most;
}, [a, b].map(png => png.toString('base64')));

const served = await Promise.all(versions.map(([, dir]) => serve(dir)));
let bad = 0;
for (const scene of scenes) {
	const [a, b] = await Promise.all(served.map(s => run(s.url, scene)));
	let same = 0;
	for (const [i, [what, value]] of a.entries()) {
		const other = b[i][1];
		const levels = Buffer.isBuffer(value) ? await apart(value, other) : 0;
		if (Buffer.isBuffer(value) ? levels <= SCREEN_LEVELS : value === other) {
			same++;
			if (/camera|autosave/.test(what) || process.argv.includes('--all')) console.log(`  =  ${what}: ${Buffer.isBuffer(value) ? `${levels} levels` : value}`);
			continue;
		}
		bad++;
		console.log(`  ≠  ${what}\n       ${versions[0][0]}: ${Buffer.isBuffer(value) ? `${levels} levels apart` : value}\n       ${versions[1][0]}: ${Buffer.isBuffer(value) ? '' : other}`);
		if (out && Buffer.isBuffer(value)) [value, other].forEach((png, k) => writeFileSync(join(out, `${what}-${versions[k][0]}.png`), png));
	}
	console.log(`${basename(scene)}: ${same} of ${a.length} identical`);
}
await browser.close();
served.forEach(s => s.server.close());
process.exitCode = bad ? 1 : 0;
