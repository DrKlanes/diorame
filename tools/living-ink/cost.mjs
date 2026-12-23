// «Tinta viva»: what it costs per frame (docs/tinta-viva.md, «Lo fino y lo denso»).
//
//   node tools/living-ink/cost.mjs [appUrl] [--throttle 1,4] [--scenes tinta-gorda,tinta-600,tinta-2000] [--frames 40]
//
// A throwaway Chromium WITH the machine's GPU (headful: headless may fall back to a software GPU), the dev page, and
// harness.js: the arithmetic alone (__inkEngine) and the real render of a frame with the effect off / continuous / 12 /
// 4, alternated frame by frame (__inkCost). --throttle slows the CPU through the browser (4 = a slow machine; the GPU is
// not slowed). `gpu` is the WebGL renderer the page reports: check it is the real card before trusting a number.
import { chromium } from '@playwright/test';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const url = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:3000/';
const throttles = arg('--throttle', '1,4').split(',').map(Number);
const scenes = arg('--scenes', 'tinta-gorda,tinta-600,tinta-2000').split(',');
const frames = +arg('--frames', 40);
const view = arg('--view', 'flat');

// --headless: no window (where one cannot be opened); the GPU is asked for explicitly, and `gpu` says what was got.
const headless = process.argv.includes('--headless');
const browser = await chromium.launch(headless
	? { headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] }
	: { headless: false, args: ['--window-size=1400,1100'] });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 1024 } })).newPage();
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.addScriptTag({ url: '/tools/living-ink/harness.js' });
const gpu = await page.evaluate(() => {
	const gl = document.createElement('canvas').getContext('webgl');
	const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
	return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
console.log('gpu:', gpu);
const cdp = await page.context().newCDPSession(page);
const camera = view === 'flat' ? {} : { type: view, camera: { x: 0, y: 0, z: 300, rotation: 0 } };
for (const rate of throttles) {
	await cdp.send('Emulation.setCPUThrottlingRate', { rate });
	for (const scene of scenes) {
		const engine = await page.evaluate(o => window.__inkEngine(o), { scene });
		const cost = await page.evaluate(o => window.__inkCost(o), { scene, frames, ...camera });
		const cpu = await page.evaluate(o => window.__inkCost(o), { scene, frames, flush: false, ...camera });
		const row = (c) => ['off', 'continua', '12', '4'].map(k => `${k} ${c[k].median} (p90 ${c[k].p90})`).join(' · ');
		console.log(`\nCPU ÷${rate} · ${scene} · ${engine.strokes} trazos, ${engine.points} puntos · vista ${view}`);
		console.log(`  aritmética: ${engine.recomputeMs} ms recalculando todo, ${engine.outlineOnlyMs} ms entre pasos · ${engine.animated} trazos animados a tamaño real`);
		console.log(`  fotograma con raster (ms): ${row(cost)}`);
		console.log(`  fotograma solo CPU   (ms): ${row(cpu)}`);
	}
}
await browser.close();
