// Every export route, N times in a row in the SAME page (a slowdown between runs shows up here), through the real UI in a
// throwaway Chrome profile with the machine's GPU (headful). Downloads never reach the user's Downloads folder: the file
// is caught in the page (createObjectURL), the anchor click is a no-op and the browser denies downloads.
//
//   node exportperf.mjs <appUrl> --pre "<steps>" --each "<steps>" [--repeat 3] [--viewport 1366x1024] [--query "a=b&c=d"]
//                       [--prefs '{"duration":5,...}'] [--inject file.js] [--shot dir] [--label name] [--timeout min]
//                       [--hash out.json --hashEvery 1 [--grid 64]] [--dump dir --dumpAt 0,75,135 [--dumpRun 1]]
//
// Steps, separated by « ; » (the UI in English: the profile starts with --lang=en-US):
//   t:Text        click the element whose text (or aria-label / title) is exactly Text
//   m:x,y         mouse click at x,y          mc:dx,y  x from the centre of the page        mr:dx,y  x from its right edge
//   k:Control+KeyE  key chord                 s:ms     wait        shot:name  screenshot (needs --shot)        eval:js
//   upload:path   a .dior into the «Load file» input (copied into the profile first: the original is never written)
//   go:Text       the export itself: starts the clock, clicks Text and waits for the file        gom:x,y  the same, by position
// --pre runs once (load the scene, pick the mode); --each runs once per repetition and must hold one go: step.
// --query: the page's query string (the switches: pixelbatch=0, pixelbatch=atlas, pixelgl=1, pngpause=0). --prefs: localStorage «diorame-video-prefs».
//
// Per run: ms to the file, its type and size; ms per frame where the route has frames (encodeFrames: gaps between
// VideoEncoder.encode calls — video, timelapse; bigReadFrames: gaps between getImageData calls of more than 200 000 px —
// GIF, PNG sequence); getImageData calls and ms; ms inside each canvas.toBlob; console warnings about readbacks. After the
// last run, a probe says whether a NEW 2D canvas of the page still draws on the GPU (a blur stack: a few ms on the GPU,
// hundreds on the CPU: the page-wide fallback of REFERENCE.md, Appendix C, 3.31.0).
// --hash: one FNV hash per frame handed to the encoder ('v:'), per big getImageData ('r:') and of the file when it is not a
// video ('b:'), written per run as <out>.<label>.<run>.json; two runs render the same pixels when their 'v:' lists match.
// --grid G adds a hash per G×G cell of each frame (<…>.grid.json): where two frames differ. --dump: the raw RGBA of the
// frames in --dumpAt (multiples of --hashEvery) of run --dumpRun (the first by default). Hashing reads every frame back: never time a hashed run.
//
// The routes measured on 13 Dec 2026 (EXP = the Export button, «s:800; mr:119,32; s:500»; ANIM = the animation-mode
// button, clicked in DRAW, «mc:270,32; s:800»; LOAD = «t:Load file; s:1500; upload:<file.dior>; s:9000»):
//   DRAW  PNG              --pre "LOAD"                    --each "EXP; t:Snapshot; go:Export PNG"   (HQ: «; t:High quality» before go)
//   DRAW  layers (ZIP)     --pre "LOAD"                    --each "EXP; t:Snapshot; t:Layers (ZIP); t:High quality; go:Export layers (ZIP)"
//   DRAW  timelapse        --pre "LOAD"                    --each "EXP; t:Timelapse (video); s:1500; go:Export video"
//   DRAW  GIF / PNG seq.   --pre "LOAD; ANIM"              --each "EXP; t:GIF; go:100%"   /   "EXP; go:PNG sequence"
//   DRAW  video (live)     --pre "LOAD; ANIM"              --each "EXP; t:Video; go:×1"
//   CINE  PNG              --pre "LOAD; t:Cinema; s:2500"  --each "EXP; t:Snapshot; go:Screen resolution"   /   "…; go:High quality"
//   CINE  GIF / PNG seq.   --pre "LOAD; ANIM; t:Cinema; s:2500"  --each as in DRAW
//   CINE  video            --pre "LOAD; t:Cinema; s:2500"  --each "EXP; t:Video; s:1200; go:Export video"  --viewport 1920x1308
//                          --prefs '{"duration":5,"loops":1,"start":"start","fps":30,"long":1920,"quality":"max","factor":2}'
// PNG, GIF and PNG sequence in CINE capture the camera where the live view has it: with a preset that travels through the
// layers (Zoom) the frame may be empty or far too close. Measure them with the camera still («cinematicSpeed»: 0 in a copy
// of the .dior) and look at one exported frame (--dump) before trusting a time. The video always starts at the clip's start.
// GIF and PNG sequence render one frame per layer (animation mode), whether or not the live view is playing: they do not
// time the whole scene in one frame.
// puppeteer-core is not a dependency of the app: install it in a temporary folder and run from there (tools/load-timing).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const puppeteer = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'x.js')).resolve('puppeteer-core')).href)).default;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const appUrl = process.argv[2] || 'http://localhost:3000/';
const pre = arg('--pre', ''), each = arg('--each', ''), repeat = +arg('--repeat', 3);
const dior = arg('--dior', null), label = arg('--label', 'run'), shotDir = arg('--shot', null), hashOut = arg('--hash', null);
const [VW, VH] = arg('--viewport', '1366x1024').split('x').map(Number);
const dumpDir = arg('--dump', null), query = arg('--query', '');
const prefs = arg('--prefs', null), inject = arg('--inject', null), timeoutMin = +arg('--timeout', 20);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dio-exportperf-'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, userDataDir: profile,
	args: ['--no-first-run', `--window-size=${VW + 34},${VH + 96}`, '--lang=en-US'].concat((process.env.EXPORTPERF_ARGS || '').split(' ').filter(Boolean)),
	defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 } });
const out = { label, viewport: [VW, VH], runs: [] };
try {
	await (await browser.target().createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'deny' });
	const page = await browser.newPage();
	const warnings = [];
	page.on('console', m => { const t = m.text(); if (/readback|willReadFrequently/i.test(t)) warnings.push(t.slice(0, 90)); });
	page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 200)));
	await page.evaluateOnNewDocument((prefs, wantHash, dumpAt, grid) => {
		if (prefs) localStorage.setItem('diorame-video-prefs', prefs);
		const X = (window.__xp = { blobs: [], enc: [], reads: 0, readMs: 0, bigReads: [], hashes: [], wantHash, dumpAt, dumps: [], grid, grids: [] });
		X.toBlob = [];
		const tb = HTMLCanvasElement.prototype.toBlob;
		HTMLCanvasElement.prototype.toBlob = function (cb, ...r) { const t0 = performance.now(); return tb.call(this, (b) => { X.toBlob.push(Math.round(performance.now() - t0)); cb(b); }, ...r); };
		const orig = URL.createObjectURL;
		URL.createObjectURL = (o) => { if (o instanceof Blob && !/javascript|css/.test(o.type)) X.blobs.push({ type: o.type, bytes: o.size, at: performance.now(), blob: o }); return orig(o); };
		HTMLAnchorElement.prototype.click = function () {};
		const g = CanvasRenderingContext2D.prototype.getImageData;
		const fnv = (d) => { let h = 0x811c9dc5; for (let i = 0; i < d.length; i += 1) { h ^= d[i]; h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
		CanvasRenderingContext2D.prototype.getImageData = function (...a) {
			const t0 = performance.now();
			try { const r = g.apply(this, a); if (X.wantHash && a[2] * a[3] > 200000) X.hashes.push('r:' + fnv(r.data)); return r; }
			finally { const t1 = performance.now(); X.reads++; X.readMs += t1 - t0; if (a[2] * a[3] > 200000) X.bigReads.push(t1); }
		};
		if (window.VideoEncoder) { const e = VideoEncoder.prototype.encode; VideoEncoder.prototype.encode = function (...a) { X.enc.push(performance.now()); return e.apply(this, a); }; }
		// The frames handed to the encoder (video, timelapse): hash through a CPU canvas, only when asked (it slows the run).
		if (wantHash && window.VideoFrame) {
			const VF = window.VideoFrame; let c = null, x = null;
			window.VideoFrame = function (src, init) {
				if (src instanceof HTMLCanvasElement && X.enc.length % X.wantHash === 0) {
					if (!c) { c = document.createElement('canvas'); x = c.getContext('2d', { willReadFrequently: true }); }
					if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
					x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0);
					const px = g.call(x, 0, 0, c.width, c.height).data;
					X.hashes.push('v:' + fnv(px));
					if (X.grid) { const G = X.grid, W = c.width, H = c.height, gw = Math.ceil(W / G), gh = Math.ceil(H / G), cells = new Int32Array(gw * gh).fill(0x811c9dc5 | 0); const u = new Uint32Array(px.buffer, px.byteOffset, W * H);
						for (let y = 0; y < H; y++) { const row = ((y / G) | 0) * gw, o = y * W; for (let x = 0; x < W; x++) { const k = row + ((x / G) | 0); cells[k] = Math.imul(cells[k] ^ u[o + x], 0x01000193); } }
						X.grids.push(Array.from(cells)); }
					if (X.dumpAt && X.dumpAt.includes(X.enc.length) && X.dumpNow) X.dumps.push({ i: X.enc.length, w: c.width, h: c.height, px: px.slice() });
				}
				return new VF(src, init);
			};
			window.VideoFrame.prototype = VF.prototype;
		}
	}, prefs, hashOut ? +arg('--hashEvery', 15) : 0, dumpDir ? arg('--dumpAt', '0').split(',').map(Number) : null, +arg('--grid', 0));
	await page.goto(appUrl + (query ? '?' + query : ''), { waitUntil: 'load', timeout: 90000 });
	await sleep(2500);
	out.gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
	if (inject) await page.evaluate(fs.readFileSync(inject, 'utf8'));
	const clickText = async (txt) => {
		for (let tries = 0; tries < 12; tries++) {
			const ok = await page.evaluate(t => {
				const all = [...document.querySelectorAll('button, [role=option], [role=menuitem], [role=radio], div, span, label')];
				const el = all.find(e => e.children.length === 0 && (e.textContent || '').trim() === t)
					|| all.find(e => (e.getAttribute('aria-label') || e.getAttribute('title') || '') === t)
					|| all.find(e => (e.textContent || '').trim() === t);
				if (!el) return false;
				const r = (el.closest('button, [role=option], [role=menuitem], [role=radio]') || el).getBoundingClientRect();
				return [r.x + r.width / 2, r.y + r.height / 2];
			}, txt);
			if (ok) { await page.mouse.click(ok[0], ok[1]); return; }
			await sleep(400);
		}
		if (shotDir) await page.screenshot({ path: path.join(shotDir, 'fail.png') });
		throw new Error('not found: ' + txt);
	};
	const probe = () => page.evaluate(async () => {
		const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d');
		const s = document.createElement('canvas'); s.width = s.height = 2048; const sx = s.getContext('2d'); sx.fillStyle = '#c33'; sx.fillRect(300, 300, 1400, 1400);
		const t0 = performance.now();
		for (let i = 0; i < 12; i++) { x.filter = 'blur(24px)'; x.drawImage(s, i, i); }
		const one = document.createElement('canvas'); one.width = one.height = 1; const ox = one.getContext('2d', { willReadFrequently: true });
		ox.drawImage(c, 1000, 1000, 1, 1, 0, 0, 1, 1); ox.getImageData(0, 0, 1, 1);   // forces the stack to finish, read on a CPU canvas
		return Math.round(performance.now() - t0);
	});
	const waitFile = async (t0, sinceBlobs) => {
		const deadline = Date.now() + timeoutMin * 60000;
		while (Date.now() < deadline) {
			const n = await page.evaluate(() => window.__xp.blobs.length);
			if (n > sinceBlobs) return;
			await sleep(100);
		}
		throw new Error('no file after ' + timeoutMin + ' min');
	};
	let goInfo = null, curRun = 0;
	const runSteps = async (steps) => {
		for (const raw of steps.split(';').map(s => s.trim()).filter(Boolean)) {
			const i = raw.indexOf(':'); const op = raw.slice(0, i), v = raw.slice(i + 1);
			if (op === 't') { await clickText(v); await sleep(700); }
			else if (op === 'm') { const [x, y] = v.split(',').map(Number); await page.mouse.click(x, y); await sleep(700); }
			else if (op === 'mc') { const [x, y] = v.split(',').map(Number); await page.mouse.click(VW / 2 + x, y); await sleep(700); }
			else if (op === 'mr') { const [x, y] = v.split(',').map(Number); await page.mouse.click(VW - x, y); await sleep(700); }
			else if (op === 's') await sleep(+v);
			else if (op === 'k') { const ks = v.split('+'); for (const k of ks.slice(0, -1)) await page.keyboard.down(k); await page.keyboard.press(ks[ks.length - 1]); for (const k of ks.slice(0, -1)) await page.keyboard.up(k); await sleep(700); }
			else if (op === 'shot') { if (shotDir) await page.screenshot({ path: path.join(shotDir, v + '.png') }); }
			else if (op === 'eval') await page.evaluate(v);
			else if (op === 'upload') { const input = await page.$('input[type=file][accept*="dior"]:not([multiple])'); if (!input) throw new Error('no .dior input'); const f = path.join(profile, path.basename(v)); fs.copyFileSync(v, f); await input.uploadFile(f); }
			else if (op === 'go' || op === 'gom') {
				const before = await page.evaluate((dr) => { const X = window.__xp; X.dumpNow = dr; X.enc = []; X.reads = 0; X.readMs = 0; X.bigReads = []; X.hashes = []; X.toBlob = []; X.grids = []; return { blobs: X.blobs.length, t0: performance.now() }; }, curRun === +arg('--dumpRun', 1) - 1);
				if (op === 'go') await clickText(v); else { const [x, y] = v.split(',').map(Number); await page.mouse.click(x, y); }
				await waitFile(before.t0, before.blobs);
				goInfo = await page.evaluate((b) => {
					const X = window.__xp; const f = X.blobs[X.blobs.length - 1];
					const gaps = (ts) => { const g = []; for (let i = 1; i < ts.length; i++) g.push(ts[i] - ts[i - 1]); g.sort((a, c) => a - c); return g; };
					const stat = (ts) => { const g = gaps(ts); if (!g.length) return null; return { n: ts.length, avg: +(g.reduce((a, c) => a + c, 0) / g.length).toFixed(1), median: +g[g.length >> 1].toFixed(1), p90: +g[Math.floor(g.length * 0.9)].toFixed(1) }; };
					return { ms: Math.round(f.at - b.t0), type: f.type, bytes: f.bytes, encodeFrames: stat(X.enc), encSpanMs: X.enc.length ? Math.round(X.enc[X.enc.length - 1] - X.enc[0]) : null,
						bigReadFrames: stat(X.bigReads), reads: X.reads, readMs: Math.round(X.readMs), toBlobMs: X.toBlob.slice(), hashes: X.hashes.slice(), grids: X.grids.slice() };
				}, before);
			}
			else throw new Error('unknown step: ' + raw);
		}
	};
	if (pre) await runSteps(pre);
	for (let r = 0; r < repeat; r++) {
		curRun = r;
		goInfo = null;
		const w0 = warnings.length;
		await runSteps(each);
		if (!goInfo) throw new Error('--each has no go: step');
		if (hashOut && !/video/.test(goInfo.type)) goInfo.hashes.push('b:' + await page.evaluate(async () => { const X = window.__xp; const d = new Uint8Array(await X.blobs[X.blobs.length - 1].blob.arrayBuffer()); let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }));
		const hashes = goInfo.hashes; delete goInfo.hashes;
		const grids = goInfo.grids; delete goInfo.grids; if (hashOut && grids.length) fs.writeFileSync(hashOut.replace(/\.json$/, `.${label}.${r + 1}.grid.json`), JSON.stringify(grids));
		goInfo.warnings = warnings.length - w0;
		out.runs.push(goInfo);
		if (dumpDir && r === +arg('--dumpRun', 1) - 1) {
			const n = await page.evaluate(() => window.__xp.dumps.length);
			for (let k = 0; k < n; k++) {
				const meta = await page.evaluate((k) => { const d = window.__xp.dumps[k]; return { i: d.i, w: d.w, h: d.h }; }, k);
				const chunks = []; const CH = 4 << 20;
				for (let off = 0; off < meta.w * meta.h * 4; off += CH) chunks.push(Buffer.from(await page.evaluate((k, off, CH) => { const b = window.__xp.dumps[k].px.subarray(off, off + CH); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, k, off, CH), 'base64'));
				fs.writeFileSync(path.join(dumpDir, `${label}.f${meta.i}.${meta.w}x${meta.h}.rgba`), Buffer.concat(chunks));
			}
		}
		if (hashOut) fs.writeFileSync(hashOut.replace(/\.json$/, `.${label}.${r + 1}.json`), JSON.stringify(hashes));
		console.log(`${label} #${r + 1} ${JSON.stringify(goInfo)}`);
		await sleep(2500);
	}
	out.gpuCanvasProbeMs = await probe();
	out.warningText = [...new Set(warnings)];
	console.log(`${label} probe(new 2D canvas, blur stack) ${out.gpuCanvasProbeMs} ms · gpu ${out.gpu} · warnings ${JSON.stringify(out.warningText)}`);
} catch (e) {
	console.log(`${label} ERROR ${String(e).slice(0, 300)}`);
} finally {
	await browser.close().catch(() => {});
	try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
}
