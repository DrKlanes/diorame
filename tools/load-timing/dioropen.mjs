// Opening a .dior through the real loader:
//   node dioropen.mjs <url> <profileDir> <file.dior> [--runs=3] [--second=<other.dior>@<ms>] [--settle=2500] [--throttle=<n>] [--welcome] [--shot=<png>@<ms>]
// Flow per run: fresh page → «Empezar a dibujar» → the file is dropped on the window (the same single loader as the gallery,
// «Abrir archivo…» and the OS launch: useSaveLoad.handleLoadProject) → wait for its name in the top bar and two frames.
// Reports, in ms from the drop: `named` (project name on screen), `painted` (two rAF later), the long tasks of the main thread
// (start and duration; the number to compare), the time inside JSON.parse of big strings ON THE MAIN THREAD, the largest gap
// between two rAF, and whether the canvas wait was on screen. --second drops another file <ms> after the first: the first load
// must be dropped (the name that ends on screen is the second file's). --settle: ms watched after the paint (8000 or more also
// catches the «Recientes» thumbnail of a file without one, rendered after 5 s with no input). --throttle: CPU slowdown of the
// page's main thread (CDP), to see the canvas wait on a fast machine. --welcome: the drop lands on the welcome instead of on
// the canvas. --shot: a PNG of the page <ms> after the drop.
// The file is only read (uploaded to a throwaway <input>): nothing is written anywhere. Created for v3.27.4; numbers in README.md.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
// puppeteer-core is not a dependency of the app: install it in a temporary folder and run from there (README.md).
const puppeteer = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'x.js')).resolve('puppeteer-core')).href)).default;
const [url, profile, file] = process.argv.slice(2);
const arg = (name, def) => ((process.argv.find(a => a.startsWith(`--${name}=`)) || `=${def}`).split('=').slice(1).join('='));
const runs = +arg('runs', 3);
const second = arg('second', '');
const settle = +arg('settle', 2500);
const throttle = +arg('throttle', 0);
const onWelcome = process.argv.includes('--welcome');
const shot = arg('shot', '');
const [shotFile, shotMs] = shot ? [shot.slice(0, shot.lastIndexOf('@')), +shot.slice(shot.lastIndexOf('@') + 1)] : ['', 0];
const [secondFile, secondMs] = second ? [second.slice(0, second.lastIndexOf('@')), +second.slice(second.lastIndexOf('@') + 1)] : ['', 0];
const stem = f => path.basename(f).replace(/\.dior(\.json)?$|\.json$/i, '').replace(/ \(\d{4}-\d\d-\d\d \d\d-\d\d\)$/, '');

const browser = await puppeteer.launch({ executablePath: (process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'), headless: true, userDataDir: profile,
	args: ['--no-first-run', '--window-size=1366,1024'], defaultViewport: { width: 1366, height: 1024 } });
const out = { url, file: path.basename(file), bytes: (await import('node:fs')).statSync(file).size, runs: [] };
for (let k = 0; k < runs; k++) {
	const page = await browser.newPage();
	const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setBlockedURLs', { urls: ['*gc.zgo.at*', '*goatcounter.com*'] });
	const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
	await page.evaluateOnNewDocument(() => {
		const M = (window.__m = { arm: 0, longTasks: [], parseMs: 0, parses: 0, maxGap: 0, wait: false });
		const now = () => performance.now();
		const parse = JSON.parse;
		JSON.parse = function (s, ...rest) {
			if (typeof s !== 'string' || s.length < 500000) return parse.call(this, s, ...rest);
			const t0 = now(); try { return parse.call(this, s, ...rest); } finally { M.parseMs += now() - t0; M.parses++; }
		};
		try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (M.arm && e.startTime >= M.arm - 5) M.longTasks.push([Math.round(e.startTime - M.arm), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: false }); } catch (_) {}
		let last = 0;
		const tick = t => {
			if (M.arm && last >= M.arm) M.maxGap = Math.max(M.maxGap, t - last);
			last = t;
			// the canvas wait (CanvasWaitHost): a fixed veil with a role=status line
			if (M.arm && !M.wait && [...document.querySelectorAll('[role=status]')].some(e => { const p = e.parentElement; return p && getComputedStyle(p).position === 'fixed'; })) M.wait = Math.round(now() - M.arm);
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	});
	await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });
	const clickText = re => page.evaluate(src => {
		const r = new RegExp(src);
		const el = [...document.querySelectorAll('button')].find(e => r.test((e.textContent || '').trim()) && e.offsetParent);
		if (el) { el.click(); return true; } return false;
	}, re.source);
	if (!onWelcome) for (let i = 0; i < 20 && !(await clickText(/^(Empezar a dibujar|Start drawing)$/)); i++) await new Promise(r => setTimeout(r, 300));
	await new Promise(r => setTimeout(r, 1500));
	// the files reach the page through a throwaway input; the drop hands them to the app's own window listener
	await page.evaluate(() => { for (const id of ['__f1', '__f2']) { const i = document.createElement('input'); i.type = 'file'; i.id = id; i.style.display = 'none'; document.body.appendChild(i); } });
	await (await page.$('#__f1')).uploadFile(file);
	if (secondFile) await (await page.$('#__f2')).uploadFile(secondFile);
	const expected = stem(secondFile || file);
	if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
	const shooting = shotFile ? new Promise(r => setTimeout(r, shotMs)).then(() => page.screenshot({ path: shotFile.replace(/\.png$/i, runs > 1 ? `-${k + 1}.png` : '.png') })).catch(() => {}) : null;
	await page.evaluate((ms, hasSecond) => {
		const drop = id => {
			const dt = new DataTransfer(); dt.items.add(document.getElementById(id).files[0]);
			for (const type of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
		};
		window.__m.arm = performance.now();
		drop('__f1');
		if (hasSecond) setTimeout(() => drop('__f2'), ms);
	}, secondMs, !!secondFile);
	const named = await page.waitForFunction(name => {
		const M = window.__m;
		if (M.named == null && [...document.querySelectorAll('button')].some(b => (b.textContent || '').trim() === name)) {
			M.named = performance.now() - M.arm;
			requestAnimationFrame(() => requestAnimationFrame(() => { M.painted = performance.now() - M.arm; }));
		}
		return M.painted != null;
	}, { timeout: 120000, polling: 16 }, expected).then(() => true).catch(() => false);
	await new Promise(r => setTimeout(r, settle));
	await shooting;
	const m = await page.evaluate(() => window.__m);
	const toasts = await page.evaluate(() => [...document.querySelectorAll('[data-sonner-toast]')].map(e => (e.textContent || '').trim().slice(0, 80)));
	const lt = m.longTasks;
	out.runs.push({
		ok: named, named: Math.round(m.named ?? -1), painted: Math.round(m.painted ?? -1),
		longest: lt.reduce((a, [, d]) => Math.max(a, d), 0), blocked: lt.reduce((a, [, d]) => a + d, 0), longTasks: lt,
		mainParseMs: Math.round(m.parseMs), mainParses: m.parses, maxRafGap: Math.round(m.maxGap), waitShownAt: m.wait, toasts, errors: errs,
	});
	await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
