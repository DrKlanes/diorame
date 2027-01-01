// The owl of the waits, painted beforehand: node tools/icono-lechuza/espera.mjs
// A wait has to move while the page is busy, and then only what the browser moves by itself does (transform and opacity, in CSS). So the
// owl of the logo is taken apart here, in layers that newui/waiting/ moves and lights: what is solid, the grain of its cloth in rounds
// (in each, the dots there were grow and more come, from the shoulders to the hem), its shadow, and the paper it is cut out of, for a
// dark page. Writes src/assets/owl-wait-*.webp, all of them of the same box but the shadow.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('../../', import.meta.url);
const [FACE, CLOTH] = [...readFileSync(new URL('lechuza.svg', import.meta.url), 'utf8').matchAll(/<path[^>]* d="([^"]+)"/g)].map(m => m[1]);

const browser = await chromium.launch(), page = await browser.newPage();
const made = await page.evaluate(async ({ FACE, CLOTH }) => {
	const INK = [35, 59, 61], PAPER = [247, 245, 240];
	/** px per unit of the logo, and the box: the owl (180 × 250) with room for its paper. */
	const K = 2, BOX = { x: -10, y: -10, w: 200, h: 268 }, SHADOW = { x: -10, y: 248, w: 160, h: 40 };
	/** How far down the cloth each round reaches, of its whole length. The last one is the logo. */
	const REACH = [.1, .24, .38, .52, .68, 0];
	const clamp = v => Math.min(1, Math.max(0, v)), soft = (v, a, b) => clamp((v - a) / (b - a));

	const webp = async (w, h, rgb, alpha) => {
		const c = document.createElement('canvas'); c.width = w; c.height = h;
		const g = c.getContext('2d'), d = g.createImageData(w, h);
		for (let i = 0; i < w * h; i++) { const a = Math.round(alpha(i) * 5) * 51; if (a) d.data.set([...rgb, a], i * 4); }
		g.putImageData(d, 0, 0);
		return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/webp', 1))).arrayBuffer())];
	};
	/** How much of each pixel a shape covers. */
	const cover = (box, draw) => {
		const c = document.createElement('canvas'); c.width = box.w * K; c.height = box.h * K;
		const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, -box.x * K, -box.y * K); draw(g);
		const px = g.getImageData(0, 0, c.width, c.height).data;
		return Float32Array.from({ length: c.width * c.height }, (_, i) => px[i * 4 + 3] / 255);
	};
	const blur = (from, w, h, sigma) => {
		const r = Math.ceil(sigma * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = k.reduce((a, b) => a + b);
		const pass = (src, dx, dy) => { const out = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = -r; j <= r; j++) v += k[j + r] * src[((y + dy * j + h) % h) * w + (x + dx * j + w) % w]; out[y * w + x] = v / sum; } return out; };
		return pass(pass(from, 1, 0), 0, 1);
	};
	/** The grain of the brand: noise of one size, spread evenly from 0 to 1. A tone darker than it leaves a dot. */
	const grain = (w, h, seed) => {
		let s = seed; const white = Float32Array.from({ length: w * h }, () => { s = (s * 48271) % 2147483647; return s / 2147483647; });
		const fine = blur(white, w, h, 1.75), wide = blur(white, w, h, 2.95), v = fine.map((f, i) => f - wide[i]), out = new Float32Array(w * h);
		[...v.keys()].sort((a, b) => v[a] - v[b]).forEach((i, n) => { out[i] = n / (w * h); });
		return out;
	};
	const dot = (tone, edge) => (tone >= 1 ? 1 : tone <= .03 ? 0 : soft(tone - edge, -.055, .055));

	const w = BOX.w * K, h = BOX.h * K, edge = grain(w, h, 11), cloth = cover(BOX, g => g.fill(new Path2D(CLOTH))), face = cover(BOX, g => g.fill(new Path2D(FACE)));
	const A = [124.96, 88.35], B = [52.11, 238.91], len = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2;
	/** The fading of the cloth in the logo (lechuza.svg), or cut short at `reach`. */
	const tone = (i, reach) => {
		const at = ((i % w / K + BOX.x - A[0]) * (B[0] - A[0]) + (Math.floor(i / w) / K + BOX.y - A[1]) * (B[1] - A[1])) / len;
		const whole = at <= .22 ? 1 : at <= .59 ? 1 - (at - .22) / .37 * .4 : .6 * (1 - (at - .59) / .41);
		return reach ? Math.min(whole, 1 - (at - .16) / reach) : whole;
	};
	const round = REACH.map(reach => Float32Array.from({ length: w * h }, (_, i) => cloth[i] * dot(tone(i, reach), edge[i])));
	const out = { solid: await webp(w, h, INK, i => Math.max(face[i], round[0][i])) };
	// Each one goes a little under the one before: on a smaller screen no line is left between the two.
	for (let n = 1; n < round.length; n++) { const under = blur(round[n - 1], w, h, 1); out[`grain-${n}`] = await webp(w, h, INK, i => (under[i] > .97 ? 0 : round[n][i])); }

	// Cut out of its paper: its outline a little further out, and closed where the face has no line.
	const line = (g, r) => { const all = new Path2D(); all.addPath(new Path2D(CLOTH)); all.addPath(new Path2D(FACE)); g.fill(all); g.lineJoin = 'round'; g.lineWidth = 2 * r; g.stroke(all); };
	const OUT = 34, KEEP = 5, big = { x: BOX.x - 40, y: BOX.y - 40, w: BOX.w + 80, h: BOX.h + 80 }, bw = big.w * K, bh = big.h * K, far = cover(big, g => line(g, OUT));
	{	// What is inside of it is paper too
		const todo = [0]; const seen = new Uint8Array(bw * bh);
		while (todo.length) { const i = todo.pop(); if (i < 0 || i >= bw * bh || seen[i] || far[i] > .5) continue; seen[i] = 1; if (i % bw) todo.push(i - 1); if (i % bw < bw - 1) todo.push(i + 1); todo.push(i - bw, i + bw); }
		for (let i = 0; i < far.length; i++) if (!seen[i]) far[i] = 1;
	}
	const rim = []; for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) { const i = y * bw + x; if (far[i] > .5 && (far[i - 1] <= .5 || far[i + 1] <= .5 || far[i - bw] <= .5 || far[i + bw] <= .5)) rim.push(x, y); }
	out.paper = await webp(w, h, PAPER, i => {
		const x = i % w + 40 * K, y = Math.floor(i / w) + 40 * K; if (far[y * bw + x] <= .5) return 0;
		let d = 1e9; for (let j = 0; j < rim.length; j += 2) d = Math.min(d, (rim[j] - x) ** 2 + (rim[j + 1] - y) ** 2);
		return soft(Math.sqrt(d) - (OUT - KEEP) * K, -.5, .5);
	});

	// The shadow, as at the lowest of the float (home/owlFloat.ts)
	const sw = SHADOW.w * K, sh = SHADOW.h * K, paper = grain(sw, sh, 5);
	out.shadow = await webp(sw, sh, INK, i => {
		const x = (i % sw / K + SHADOW.x - 68.15) / 67, y = (Math.floor(i / sw) / K + SHADOW.y - 267.26) / 15.7, fx = .161, fy = -.752;
		// Of a radial gradient with its light off the centre: where the ray from the light through the point leaves the ellipse
		const dx = x - fx, dy = y - fy, a = dx * dx + dy * dy, b = fx * dx + fy * dy, t = a && 1 / ((-b + Math.sqrt(Math.max(0, b * b + a * (1 - fx * fx - fy * fy)))) / a);
		return dot(clamp(1 - (t - .26) / .74), paper[i]);
	});
	return out;
}, { FACE, CLOTH });
await browser.close();
for (const [name, bytes] of Object.entries(made)) { writeFileSync(new URL(`src/assets/owl-wait-${name}.webp`, root), Buffer.from(bytes)); console.log(name, bytes.length); }
