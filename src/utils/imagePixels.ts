// Pure pixel work for imported pictures (v3.30.0): their colours (what Super Riso prints them with) and the automatic
// background removal. No AI and no DOM: RGBA buffers in, RGBA buffers out, so they run the same in Node tests.
import { oklab, dP, type RGB } from '../components/strata/canvas/superRiso/inks';

export const IMAGE_MAX_INKS = 6;

const hex2 = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');

/**
 * The picture's colours with their share of its opaque pixels: 4-bit bins, the 64 fullest kept as seeds, every bin to
 * its nearest seed (OKLab), then the closest pair merged (the heavier survives) down to IMAGE_MAX_INKS. Colours under
 * 2 % are dropped. Deterministic. Empty for a picture with no opaque pixel.
 */
export function measureInks(d: Uint8ClampedArray): [string, number][] {
	const sum = new Float64Array(4096 * 3), n = new Float64Array(4096);
	const step = Math.max(1, Math.floor(d.length / 4 / 60000));
	for (let p = 0; p < d.length; p += 4 * step) {
		if (d[p + 3] < 128) continue;
		const b = ((d[p] >> 4) << 8) | ((d[p + 1] >> 4) << 4) | (d[p + 2] >> 4);
		sum[b * 3] += d[p]; sum[b * 3 + 1] += d[p + 1]; sum[b * 3 + 2] += d[p + 2]; n[b]++;
	}
	const bins: { rgb: RGB; w: number }[] = [];
	for (let b = 0; b < 4096; b++) if (n[b] > 0) bins.push({ rgb: [sum[b * 3] / n[b], sum[b * 3 + 1] / n[b], sum[b * 3 + 2] / n[b]], w: n[b] });
	if (!bins.length) return [];
	bins.sort((a, b) => b.w - a.w);
	type G = { rgb: RGB; w: number; L: RGB };
	const lab = (c: RGB) => oklab([c[0] / 255, c[1] / 255, c[2] / 255]);
	const groups: G[] = bins.slice(0, 64).map(b => ({ rgb: [b.rgb[0] * b.w, b.rgb[1] * b.w, b.rgb[2] * b.w], w: b.w, L: lab(b.rgb) }));
	for (const b of bins.slice(64)) {
		const L = lab(b.rgb);
		let best = groups[0], bd = Infinity;
		for (const g of groups) { const dd = dP(L, g.L); if (dd < bd) { bd = dd; best = g; } }
		best.rgb[0] += b.rgb[0] * b.w; best.rgb[1] += b.rgb[1] * b.w; best.rgb[2] += b.rgb[2] * b.w; best.w += b.w;
	}
	const mean = (g: G): RGB => [g.rgb[0] / g.w, g.rgb[1] / g.w, g.rgb[2] / g.w];
	for (const g of groups) g.L = lab(mean(g));
	while (groups.length > IMAGE_MAX_INKS) {
		let bi = 0, bj = 1, bd = Infinity;
		for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
			const dd = dP(groups[i].L, groups[j].L);
			if (dd < bd) { bd = dd; bi = i; bj = j; }
		}
		const [keep, drop] = groups[bi].w >= groups[bj].w ? [groups[bi], groups[bj]] : [groups[bj], groups[bi]];
		// The heavier colour survives as it is (a merged mean would invent a colour the picture does not have).
		const k = (keep.w + drop.w) / keep.w;
		keep.rgb = [keep.rgb[0] * k, keep.rgb[1] * k, keep.rgb[2] * k];
		keep.w += drop.w;
		groups.splice(groups.indexOf(drop), 1);
	}
	const total = groups.reduce((a, g) => a + g.w, 0);
	const kept = groups.filter(g => g.w / total >= .02);
	const keptTotal = kept.reduce((a, g) => a + g.w, 0);
	return kept.sort((a, b) => b.w - a.w).map(g => {
		const c = mean(g);
		return ['#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]), Math.round(g.w / keptTotal * 1000) / 1000];
	});
}

/** Whether the picture has no transparency of its own (under 0.5 % of its pixels below alpha 250): it has a background. */
export function isOpaque(d: Uint8ClampedArray): boolean {
	let clear = 0;
	for (let p = 3; p < d.length; p += 4) if (d[p] < 250) clear++;
	return clear < d.length / 4 * .005;
}

const median = (v: number[]) => { const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

/**
 * Automatic background removal, no AI: the background is the colour of the picture's edge (median of the border
 * pixels), and it is cleared by a flood fill from the edge, so the same colour enclosed by the drawing (the white of an
 * eye) stays. The tolerance adapts to how much the edge varies (a scanned sheet's grain and shading); between half and
 * all of it, alpha ramps down and the colour is un-mixed from the background, so antialiased edges keep no halo.
 *
 * @returns the new RGBA pixels, or null when the edge has no clear background colour (a photo, a busy border)
 */
export function removeBackground(d: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray<ArrayBuffer> | null {
	const border: number[] = [];
	const step = Math.max(1, Math.floor((2 * (w + h)) / 4000));
	for (let x = 0; x < w; x += step) border.push(x, (h - 1) * w + x);
	for (let y = 0; y < h; y += step) border.push(y * w, y * w + w - 1);
	const opaque = border.filter(i => d[i * 4 + 3] > 200);
	if (opaque.length < 8) return null;
	const bg = [0, 1, 2].map(c => median(opaque.map(i => d[i * 4 + c])));
	const dist = (i: number) => Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]) / 255;
	const bd = opaque.map(dist).sort((a, b) => a - b);
	// At least 60 % of the edge must be one colour, give or take a scan's grain.
	if (bd[Math.floor(bd.length * .6)] > .12) return null;
	const spread = bd[Math.floor(bd.length * .9)];
	const t2 = Math.min(.25, Math.max(.06, Math.min(spread, .2) * 1.5 + .04)), t1 = t2 * .5;

	const out = new Uint8ClampedArray(d.length);
	out.set(d);
	const seen = new Uint8Array(w * h);
	const stack: number[] = [];
	const push = (i: number) => { if (!seen[i] && d[i * 4 + 3] > 0 && dist(i) < t2) { seen[i] = 1; stack.push(i); } else seen[i] = 1; };
	for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
	for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
	while (stack.length) {
		const i = stack.pop()!;
		const a = Math.min(1, Math.max(0, (dist(i) - t1) / (t2 - t1)));
		const k = a * a * (3 - 2 * a);
		const p = i * 4;
		out[p + 3] = Math.round(d[p + 3] * k);
		if (k > 0) for (let c = 0; c < 3; c++) out[p + c] = bg[c] + (d[p + c] - bg[c]) / k;
		const x = i % w, y = (i - x) / w;
		if (x > 0) push(i - 1);
		if (x < w - 1) push(i + 1);
		if (y > 0) push(i - w);
		if (y < h - 1) push(i + w);
	}
	return out;
}
