// The Fotocopia zone maps (xeroxMapsCore.regionCore) and the Stencil colour conversion are memoised by colour since v3.31.0
// (the CINEMA video computes them on every frame). Same function on the same bytes: the output must not move by a bit.
// The reference hashes were taken with the code before the memo (v3.30.11).
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { regionCore, mapSize } from '../src/components/strata/canvas/superRiso/xeroxMapsCore';
import { inkLabMemo } from '../src/components/strata/canvas/superRiso/stencilCpu';
import { oklab, lin, type RGB } from '../src/components/strata/canvas/superRiso/inks';

// A drawing-like picture: flat zones, outlines and an antialiased gradient band (many distinct colours), on paper.
function picture(w: number, h: number): Uint8ClampedArray {
	const d = new Uint8ClampedArray(w * h * 4);
	let s = 12345; const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const i = (y * w + x) * 4;
		let c = [244, 240, 230];
		const cx = (x - w * .35) / (w * .2), cy = (y - h * .4) / (h * .25), e = cx * cx + cy * cy;
		if (e < 1) c = [220, 40, 60];
		if (Math.abs(e - 1) < .06) c = [30, 30, 35];
		if (x > w * .6 && y > h * .2 && y < h * .8) c = [20 + ((x * 7) % 60), 90, 200 - ((y * 3) % 80)];
		if (x > w * .1 && x < w * .5 && y > h * .75) { const t = x / w; c = [Math.round(255 * t), Math.round(200 * (1 - t)), 120]; }
		if (r() < .002) c = [Math.round(r() * 255), Math.round(r() * 255), Math.round(r() * 255)];
		d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
	}
	return d;
}
const sha = (a: ArrayLike<number> | null) => a ? createHash('sha256').update(Buffer.from(Uint8Array.from(a as ArrayLike<number>))).digest('hex') : 'null';

describe('regionCore memoised by colour', () => {
	const [w, h] = mapSize(1300, 900, true);
	const d = picture(w, h);
	const base = { keys: ['#dc283c', '#1e5ac8', '#202024'], srcPaper: [244 / 255, 240 / 255, 230 / 255] as [number, number, number], nk: 3, cover: .7, seed: 7 };
	it.each([
		['marker', { fill: false }],
		['fill', { fill: true }],
		['fill stable', { fill: true, stable: true, boxHex: ['#dc283c', '#1e5ac8', '#202024'] }],
	])('%s: the same bytes as before', (name, extra) => {
		const m = regionCore(d, w, h, { ...base, ...extra });
		const got = `${sha(m.ids)} ${sha(m.ori)} ${m.oriW}x${m.oriH} ${m.rows}`;
		expect(got).toBe(GOLDEN[name as string]);
	});
});

const GOLDEN: Record<string, string> = {
	'marker': 'null e3dde2aad6bbdf510c3c89a079c2eff55439f4ad2eac623fa087c9d5b4b1779e 1536x1065 3',
	'fill': 'f7c40efd7238ae39c95db4222a6644865db5add5a5eb8ac1dd940be422c2cb76 30fae333a576ef9c8b98a09ad817843477de398b5a3c20918228350cf4e1e0a0 1536x1065 3',
	'fill stable': 'f7c40efd7238ae39c95db4222a6644865db5add5a5eb8ac1dd940be422c2cb76 30fae333a576ef9c8b98a09ad817843477de398b5a3c20918228350cf4e1e0a0 1536x1065 3',
};

// Stencil: the memo against the literal per-pixel expression it replaced (v3.30.11), on every colour of the picture plus
// random ones, on white and on coloured paper. Exact equality, element by element.
describe('Stencil ink colour memoised', () => {
	const s2l = (v: number) => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
	const l2s = (x: number) => x <= .0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - .055;
	const d = picture(320, 220);
	let s = 99; const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
	for (let i = 0; i < 4000; i++) { const k = (r() * (d.length / 4)) | 0; d[k * 4] = (r() * 256) | 0; d[k * 4 + 1] = (r() * 256) | 0; d[k * 4 + 2] = (r() * 256) | 0; }
	it.each([['white', [1, 1, 1]], ['cream', [244 / 255, 240 / 255, 230 / 255]], ['kraft', [.62, .5, .36]]])('%s paper', (_n, paper) => {
		const sp = lin(paper as RGB).map(v => Math.max(v, .02)), ink = inkLabMemo(sp);
		let diff = 0;
		for (let i = 0; i < d.length / 4; i++) {
			const want = oklab([0, 1, 2].map(j => l2s(Math.min(1, s2l(d[i * 4 + j] / 255) / sp[j]))) as RGB);
			const got = ink(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
			if (got[0] !== want[0] || got[1] !== want[1] || got[2] !== want[2]) diff++;
		}
		expect(diff).toBe(0);
	});
});
