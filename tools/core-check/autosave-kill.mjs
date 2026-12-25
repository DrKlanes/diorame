// The browser killed, for real, while it writes the safety copy of a heavy drawing (README.md): what the next one finds has to be
// the drawing as some write left it, whole, and never older than the last one the page was told was on disk.
//
//   node tools/core-check/autosave-kill.mjs <build dir> [--browser chromium|webkit] [--times 12] [--at-once 4] [--strokes 600]
//
// Each time: a profile of its own, a drawing of `strokes` × 340 points, and strokes, undos and layers moved, one after another;
// its processes are killed as a block is stored ahead or as the record is written. Then the same profile again, and «Continuar trabajo anterior».
import { chromium, webkit } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { openApp, serve } from '../cinema-perf/app.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const name = arg('--browser', 'chromium'), times = +arg('--times', 12), atOnce = +arg('--at-once', 4), strokes = +arg('--strokes', 600);
const engine = { chromium, webkit }[name], { server, url } = await serve(resolve(process.argv[2]));
const temporary = mkdtempSync(join(tmpdir(), 'diorame-kill-')), scene = join(temporary, 'pesado.dior');
writeFileSync(scene, JSON.stringify({
	projectName: 'pesado', totalLayers: 3,
	shapes: Array.from({ length: strokes }, (_, i) => ({
		id: `s${i}`, type: 'stroke', color: '#E5493A', zIndex: -150 * (i % 3), brushMode: 'uniform', brushThickness: 20,
		points: Array.from({ length: 340 }, (_, k) => { const a = 2 * Math.PI * k / 340; return { x: (i % 30) * 20 - 300 + 9 * Math.cos(a), y: Math.floor(i / 30) * 18 - 200 + 9 * Math.sin(a) }; }),
	})),
}));

/** Every record written, as the shapes it stands for, told to this side as it is asked for and as it is on disk. */
const watch = () => {
	const blocks = new Map(), { put } = IDBObjectStore.prototype;
	const digest = shapes => { let h = shapes.length; for (const s of shapes) for (const c of `${s.id}${s.color}${s.points.length}${s.points[0].x.toFixed(3)}`) h = (h * 31 + c.charCodeAt(0)) | 0; return `${shapes.length}:${h}`; };
	window.__digest = digest;
	IDBObjectStore.prototype.put = function (value, key) {
		if (/^diorame-heavy-block:/.test(key)) { blocks.set(key, value); console.log('ahead'); }
		if (/^diorame-(copy|heavy):/.test(key)) {
			const is = digest([...(value.blocks ?? []).flatMap(k => blocks.get(k)), ...value.shapes]);
			console.log(`asked ${is}`);
			this.transaction.addEventListener('complete', () => console.log(`safe ${is}`));
		}
		return put.call(this, value, key);
	};
};
const options = { viewport: { width: 1366, height: 900 }, locale: 'es-ES', serviceWorkers: 'block', acceptDownloads: true };
/** The processes of the browser that has this profile open: the one with it in its command line, and all that hang from it. */
const processesOf = profile => {
	const rows = (process.platform === 'win32'
		? execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $($_.CommandLine)" }'], { encoding: 'utf8', maxBuffer: 1e8 })
		: execFileSync('ps', ['-eo', 'pid=,ppid=,args='], { encoding: 'utf8' })).split(/\r?\n/).map(r => { const [pid, parent] = r.trim().split(/\s+/).map(Number); return { pid, parent, its: r.includes(profile) }; });
	const pids = new Set(rows.filter(r => r.its).map(r => r.pid));
	for (let before = -1; before !== pids.size;) { before = pids.size; for (const r of rows) if (pids.has(r.parent)) pids.add(r.pid); }
	pids.delete(process.pid);
	return [...pids];
};
const kill = pid => { try { process.kill(pid, 'SIGKILL'); } catch { /* gone with another */ } };

async function once(n) {
	const profile = join(temporary, `p${n}`);
	let context = await engine.launchPersistentContext(profile, options);
	const page = context.pages()[0] ?? await context.newPage(), asked = [], safe = [];
	// Killed at the `left`th block stored ahead or, every other time, at the `left`th record, and a moment later.
	const at = n % 2 ? 'asked' : 'ahead';
	let left = Infinity, died;
	const dead = new Promise(resolve => { died = resolve; });
	page.on('console', m => {
		const [what, is] = m.text().split(' ');
		if (what === 'asked') asked.push(is);
		if (what === 'safe') safe.push(is);
		if (what !== at || --left) return;
		setTimeout(() => { const before = [...safe]; pids.forEach(kill); died(before); }, n % 4 > 1 ? 6 * Math.random() : 0);
	});
	await page.addInitScript(watch);
	await openApp(page, url, scene);
	const pids = processesOf(profile);
	const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 5 }); await page.mouse.up(); };
	let over = false;
	const drawing = (async () => {
		for (let k = 0; !over; k++) {
			if (k % 4 === 2) { await page.keyboard.press('m'); await drag([650, 420], [660 + 5 * k, 430]); await page.keyboard.press('b'); }
			else if (k % 4 === 3) await page.keyboard.press('Control+z');
			else await drag([500, 300 + 7 * k], [800, 330 + 7 * k]);
			await page.waitForTimeout(1300 + 400 * Math.random());
		}
	})().catch(() => {});
	while (!safe.length) await new Promise(r => { setTimeout(r, 50); });
	left = 1 + Math.floor((at === 'asked' ? 3 : 30) * Math.random());
	const before = await dead;
	over = true;
	await drawing;
	await context.close().catch(() => {});

	context = await engine.launchPersistentContext(profile, options);
	const back = context.pages()[0] ?? await context.newPage();
	await back.addInitScript(watch);
	await back.addInitScript(() => { localStorage.setItem('diorame-language', 'es'); localStorage.setItem('diorame-onboarding-seen', 'true'); localStorage.setItem('diorame-tour-seen', 'true'); for (const p of ['showSaveFilePicker', 'showOpenFilePicker']) { Reflect.deleteProperty(Window.prototype, p); Reflect.deleteProperty(window, p); } });
	const first = back.waitForEvent('console', m => m.text().startsWith('asked'));
	await back.goto(url);
	await back.getByRole('button', { name: 'Continuar trabajo anterior', exact: true }).click();
	const found = (await first).text().split(' ')[1];
	await context.close();
	const which = asked.lastIndexOf(found), least = asked.lastIndexOf(before.at(-1));
	return { processes: pids.length, during: at === 'ahead' ? 'blocks ahead' : 'the record', asked: asked.length, onDisk: before.length, found: which + 1, ok: which >= 0 && which >= least };
}

const got = [];
for (let n = 0; n < times; n += atOnce) got.push(...await Promise.all(Array.from({ length: Math.min(atOnce, times - n) }, (_, i) => once(n + i).catch(e => ({ ok: false, error: e.message.split('\n')[0] })))));
server.close();
rmSync(temporary, { recursive: true, force: true, maxRetries: 5 });
console.table(got);
console.log(`${name}: ${got.filter(g => g.ok).length} of ${times} whole`);
process.exit(got.every(g => g.ok) ? 0 : 1);
