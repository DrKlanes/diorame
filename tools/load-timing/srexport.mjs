// Exporting right when Super Riso appears, through the real UI:
//   node srexport.mjs <url> <profileDir> [--cold] [--tech=xerox|stencil|riso] [--delay=ms] [--at=ms] [--cancel=ms] [--shot=<png>@<ms>] [--headed] [--nowarm] [--noexport] [--idle=ms]
//   --cold    no GPU shader disk cache (pass a NEW profile per call): every program is compiled again
//   --tech    the technique whose first appearance is measured (default xerox, whose default style is the marker: FS_XCOLOR_M alone is ~6 s cold on Direct3D)
//   --delay   ms between the effect appearing in the live view and the export click (default 0 = the frame after)
//   --at      instead: the export click that many ms after the switch, whether the effect is on screen or not (while it compiles)
//   --cancel  click «Cancelar» in the progress modal that many ms after the export click
//   --shot    a PNG of the page <ms> after the export click
//   --headed  a real window instead of headless Chrome (frames are then the ones a screen gets)
//   --nowarm  diagnosis: the shader-cache warmer does nothing (does its blocking link wait hold the frames back?)
//   --noexport  nothing is exported: only the wait of the live view (switch → effect) and the `--idle` ms after it (default 4000),
//             then Chrome is closed. A NEW profile without --cold is a first session that DOES write the shader disk cache; the
//             same profile again is the 2nd / 3rd session (`effectAt` then says whether the programs were in the disk cache)
// Flow: example scene → «Cine» → Super Riso on (Riso) → 5 s → the technique is switched (xerox / stencil; riso measures the
// switch-on itself) → the export menu is opened with «Captura» expanded → the first WebGL draw after the switch = the effect is
// on screen → the «Alta calidad» option is clicked. The download is captured (the anchor's click is patched): nothing is saved.
// Reports, in ms: `effectAt` (from the switch to the effect on screen), `exportMs` (from the export click to the file being
// handed to the browser), the long tasks of the main thread after the export click (`longest` and `blocked` are the numbers to
// compare), the largest gap between two frames (rAF) and how many there were until the file, when the progress modal was
// first on screen (`modalAt`) and what it said, and the size of the PNG. `prepGap` / `prepFrames` / `prepTasks`: the same frame
// and long-task numbers between the switch and the effect (the live view's own wait, with or without an export). With
// --noexport, `postGap` / `postFrames` / `postGaps` ([ms after the effect, length] of every gap > 100 ms): the frames of the idle time.
// Created for v3.27.4 (C); numbers in README.md.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
// puppeteer-core is not a dependency of the app: install it in a temporary folder and run from there (README.md).
const puppeteer = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'x.js')).resolve('puppeteer-core')).href)).default;
const [url, profile] = process.argv.slice(2);
const arg = (name, def) => ((process.argv.find(a => a.startsWith(`--${name}=`)) || `=${def}`).split('=').slice(1).join('='));
const cold = process.argv.includes('--cold');
const tech = arg('tech', 'xerox'), delay = +arg('delay', 0), at = +arg('at', 0), cancel = +arg('cancel', 0), shot = arg('shot', '');
const [shotFile, shotMs] = shot ? [shot.slice(0, shot.lastIndexOf('@')), +shot.slice(shot.lastIndexOf('@') + 1)] : ['', 0];
const noexport = process.argv.includes('--noexport'), idle = +arg('idle', 4000), srwait = +arg('srwait', 5000);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: (process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'), headless: !process.argv.includes('--headed'), userDataDir: profile,
	args: ['--no-first-run', '--window-size=1366,1024'].concat(cold ? ['--disable-gpu-shader-disk-cache'] : []), defaultViewport: { width: 1366, height: 1024 } });
const page = await browser.newPage();
// never send analytics from a measurement (the production host loads GoatCounter)
const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setBlockedURLs', { urls: ['*gc.zgo.at*', '*goatcounter.com*'] });
const errs = []; page.on('console', m => { if (/SuperRiso|error/i.test(m.text())) errs.push(m.text().slice(0, 200)); }); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.evaluateOnNewDocument(({ delay, at, nowarm, noexport }) => {
	// diagnosis only: the shader-cache warmer (superRiso/shaderCache.ts, a Blob worker) answers «done» without compiling anything
	if (nowarm) { const W = window.Worker; window.Worker = function (u, o) { if (!String(u).startsWith('blob:')) return new W(u, o); const w = { postMessage() { setTimeout(() => w.onmessage && w.onmessage({ data: 1 }), 0); }, terminate() {} }; return w; }; }
	try { localStorage.setItem('diorame-fx-expanded', 'true'); } catch (_) {}            // FX panel expanded: the technique selector
	const M = (window.__m = { arm: 0, effectAt: null, exportAt: 0, dlAt: null, dlBytes: 0, longTasks: [], maxGap: 0, frames: 0, prepGap: 0, prepFrames: 0, prepTasks: [], prepTicks: [], postGap: 0, postFrames: 0, postGaps: [], modalAt: null, modalTexts: [], toasts: [] });
	const now = () => performance.now();
	const find = re => [...document.querySelectorAll('button, [role=option], [role=menuitem], [role=button], div')].reverse().find(e => re.test((e.textContent || '').trim()) && e.offsetParent && e.children.length < 6);
	window.__find = find;
	window.__exportAt = ms => setTimeout(() => exportNow(), ms);
	// the export click, from inside the page: no round trip between «the effect is on screen» and the click
	const exportNow = () => { const el = find(/^(Alta calidad|High quality)$/); M.exportAt = now(); if (el) el.click(); else M.noOption = true; };
	const P = WebGL2RenderingContext.prototype, draw = P.drawArrays;
	P.drawArrays = function (...a) {
		// the first draw after the switch is the live engine's first render with the technique: the frame the effect appears in
		if (M.arm && M.effectAt == null) { M.effectAt = now() - M.arm; if (!at && !noexport) requestAnimationFrame(() => (delay ? setTimeout(exportNow, delay) : exportNow())); }
		return draw.apply(this, a);
	};
	// downloads: captured, never saved
	const click = HTMLAnchorElement.prototype.click;
	HTMLAnchorElement.prototype.click = function () {
		if (!this.download) return click.call(this);
		M.dlAt = now() - M.exportAt; M.dlName = this.download;
		fetch(this.href).then(r => r.blob()).then(b => { M.dlBytes = b.size; }).catch(() => {});
	};
	try { new PerformanceObserver(l => { for (const e of l.getEntries()) {
		if (M.exportAt && e.startTime >= M.exportAt - 5) M.longTasks.push([Math.round(e.startTime - M.exportAt), Math.round(e.duration)]);
		else if (M.arm && e.startTime >= M.arm && (M.effectAt == null || e.startTime < M.arm + M.effectAt)) M.prepTasks.push([Math.round(e.startTime - M.arm), Math.round(e.duration)]);
	} }).observe({ type: 'longtask', buffered: false }); } catch (_) {}
	// frames: the gap that starts at the export click counts too (a page frozen from the click has no earlier frame to count from)
	let last = 0;
	const tick = t => {
		if (M.exportAt && M.dlAt == null) { M.maxGap = Math.max(M.maxGap, t - Math.max(last, M.exportAt)); M.frames++; }
		// the same while the technique compiles (from the switch to the effect), export or not
		if (M.arm && M.effectAt == null) { M.prepGap = Math.max(M.prepGap, t - Math.max(last, M.arm)); M.prepFrames++; M.prepTicks.push(Math.round(t - M.arm)); }
		if (noexport && M.effectAt != null) { const g = t - Math.max(last, M.arm + M.effectAt); M.postGap = Math.max(M.postGap, g); M.postFrames++; if (g > 100) M.postGaps.push([Math.round(last - M.arm - M.effectAt), Math.round(g)]); }
		last = t;
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
	// what is on screen, read from a timer (not from the frames it is meant to judge)
	setInterval(() => {
		if (!M.exportAt) return;
		const dlg = [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].find(e => e.getClientRects().length);
		const text = dlg ? (dlg.textContent || '').trim().slice(0, 60) : '';
		if (dlg && M.modalAt == null) M.modalAt = Math.round(now() - M.exportAt);
		if (text && M.modalTexts[M.modalTexts.length - 1] !== text.replace(/\d+%$/, '')) M.modalTexts.push(text.replace(/\d+%$/, ''));
		for (const li of document.querySelectorAll('[data-sonner-toast]')) { const s = (li.textContent || '').trim().slice(0, 140); if (s && !M.toasts.includes(s)) M.toasts.push(s); }
	}, 50);
	window.__renderer = () => { const c = document.createElement('canvas').getContext('webgl2'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; };
}, { delay, at, nowarm: process.argv.includes('--nowarm'), noexport });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });
const clickText = re => page.evaluate(src => { const el = window.__find(new RegExp(src)); if (el) { el.click(); return true; } return false; }, re.source);
for (let k = 0; k < 20 && !(await clickText(/^(Cargar escena de ejemplo|Load example scene)$/)); k++) await sleep(300);
await page.waitForFunction(() => !document.querySelector('[role=dialog]'), { timeout: 60000 }).catch(() => {});
await sleep(1500);
if (!(await clickText(/^(Cine|Cinema)$/))) throw new Error('«Cine» not found');
await sleep(2500);
// the Super Riso button is found by its icon (design-system/icons.ts, 'fx-super-riso'); the export button, by its icon too ('export')
const srOn = () => page.evaluate(arm => {
	const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /cx="16" cy="16" r="1.4"/.test(b.innerHTML));
	if (!b) return false; if (arm) window.__m.arm = performance.now(); b.click(); return true;
}, tech === 'riso');
const openExport = async () => {
	const ok = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /M12 4\.5V15M12 4\.5L8\.4 8/.test(b.innerHTML)); if (b) b.click(); return !!b; });
	if (!ok) throw new Error('export button not found');
	await sleep(150);
	if (!(await clickText(/^(Captura|Snapshot)$/))) throw new Error('«Captura» not found');
};
if (tech === 'riso') {
	// the export menu first: opening it after the click would lose the first frames
	await openExport();
	if (!(await srOn())) throw new Error('Super Riso button not found');
} else {
	if (!(await srOn())) throw new Error('Super Riso button not found');
	await sleep(srwait);
	const label = tech === 'stencil' ? /^Stencil$/ : /^(Fotocopia|Photocopy)$/;
	const ok = await page.evaluate(src => { const el = window.__find(new RegExp(src)); if (!el) return false; window.__m.arm = performance.now(); el.click(); return true; }, label.source);
	if (!ok) throw new Error(`technique ${tech} not found`);
	if (!noexport) await openExport();
}
if (at) await page.evaluate(ms => window.__exportAt(Math.max(0, ms - (performance.now() - window.__m.arm))), at);
if (noexport) { await page.waitForFunction(() => window.__m.effectAt != null, { timeout: 120000, polling: 50 }); await sleep(idle); }
else await page.waitForFunction(() => window.__m.exportAt > 0, { timeout: 90000, polling: 50 });
const t0 = Date.now();
let shotDone = !shotFile, cancelDone = !cancel, cancelled = false;
while (!noexport && Date.now() - t0 < 90000) {
	const el = Date.now() - t0;
	if (!shotDone && el >= shotMs) { shotDone = true; await page.screenshot({ path: shotFile }); }
	if (!cancelDone && el >= cancel) { cancelDone = true; cancelled = await clickText(/^(Cancelar|Cancel)$/); }
	if (await page.evaluate(() => window.__m.dlAt != null)) break;
	if (cancelled && el >= cancel + 4000) break;
	await sleep(50);
}
if (!noexport) await sleep(1500);
const m = await page.evaluate(() => window.__m);
const r = x => x == null ? null : Math.round(x);
const lt = m.longTasks.map(t => t[1]);
console.log(JSON.stringify({
	url, cold, tech, delay, at, renderer: await page.evaluate(() => window.__renderer()),
	effectAt: r(m.effectAt), exportMs: r(m.dlAt), file: m.dlName || null, bytes: m.dlBytes,
	longest: lt.length ? Math.max(...lt) : 0, blocked: lt.reduce((a, b) => a + b, 0), longTasks: m.longTasks, maxGap: r(m.maxGap), frames: m.frames, prepGap: r(m.prepGap), prepFrames: m.prepFrames, prepTasks: m.prepTasks, prepTicks: m.prepTicks, postGap: noexport ? r(m.postGap) : undefined, postFrames: noexport ? m.postFrames : undefined, postGaps: noexport ? m.postGaps : undefined,
	modalAt: m.modalAt, modalTexts: m.modalTexts, toasts: m.toasts, cancelled: cancel ? cancelled : undefined, noOption: m.noOption, errors: errs,
}));
await browser.close();
