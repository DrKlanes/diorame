// The canvas core: where the milliseconds go (README.md). The CPU profile of one moment of speed.mjs, by function.
//
//   node tools/core-check/profile.mjs <build dir> --scene mediano --what "arc, effects" [--top 25] [--ms 2500]
//
// A build made with `npx vite build --minify false --outDir <dir>` keeps the names of the functions.
import { chromium } from '@playwright/test';
import { GPU, serve } from '../cinema-perf/app.mjs';
import { WHAT, openScene, runGesture } from './moments.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const site = await serve(process.argv[2]);
const browser = await chromium.launch({ headless: true, args: GPU });
const what = arg('--what', 'arc');
const { page, cdp } = await openScene(browser, site.url, arg('--scene', 'mediano'));
const [before, gesture] = WHAT[what];
await page.evaluate(a => window.__core.do(...a), before);
await page.waitForTimeout(500);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
await runGesture(page, cdp, gesture, +arg('--ms', 2500), {
	begin: () => cdp.send('Profiler.start'),
	end: async () => {
		const { profile } = await cdp.send('Profiler.stop');
		const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
		profile.samples.forEach((id, i) => {
			const n = byId.get(id), key = `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
			self.set(key, (self.get(key) ?? 0) + profile.timeDeltas[i] / 1000);
		});
		const total = (profile.endTime - profile.startTime) / 1000;
		console.log(`${what}: ${Math.round(total)} ms`);
		for (const [k, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, +arg('--top', 25))) console.log(`${(100 * ms / total).toFixed(1).padStart(6)} %  ${ms.toFixed(1).padStart(8)} ms  ${k}`);
	},
});
await browser.close();
site.server.close();
