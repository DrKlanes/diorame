// Pure pixel work for imported pictures (v3.30.0): their colours (what Super Riso prints them with) and the automatic
// background removal. No AI and no DOM: RGBA buffers in, RGBA buffers out, so they run the same in Node tests.
import { oklab, dP, type RGB } from '../components/strata/canvas/superRiso/inks';
import type { Point } from '../types/strataTypes';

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

/** The edge's background colour and the tolerance picked for it, or null when the edge has no clear background. */
export type Background = { rgb: [number, number, number]; auto: number };

/**
 * The background is the colour of the picture's edge (median of the border pixels). At least 60 % of the edge must be
 * that colour, give or take a scan's grain; the automatic tolerance adapts to how much the edge varies.
 */
export function findBackground(d: Uint8ClampedArray, w: number, h: number): Background | null {
	const border: number[] = [];
	const step = Math.max(1, Math.floor((2 * (w + h)) / 4000));
	for (let x = 0; x < w; x += step) border.push(x, (h - 1) * w + x);
	for (let y = 0; y < h; y += step) border.push(y * w, y * w + w - 1);
	const opaque = border.filter(i => d[i * 4 + 3] > 200);
	if (opaque.length < 8) return null;
	const rgb = [0, 1, 2].map(c => median(opaque.map(i => d[i * 4 + c]))) as [number, number, number];
	const bd = opaque.map(i => Math.hypot(d[i * 4] - rgb[0], d[i * 4 + 1] - rgb[1], d[i * 4 + 2] - rgb[2]) / 255).sort((a, b) => a - b);
	if (bd[Math.floor(bd.length * .6)] > .12) return null;
	const spread = bd[Math.floor(bd.length * .9)];
	return { rgb, auto: Math.min(.25, Math.max(.06, Math.min(spread, .2) * 1.5 + .04)) };
}

/** Tolerance range of the panel's slider (colour distance, 0–1). */
export const TOLERANCE_MIN = .02, TOLERANCE_MAX = .4;

export type CutOptions = {
	/** colour distance from the background that is fully cleared at its top end (null: no background removal) */
	tolerance: number | null;
	/** also clear the background colour enclosed by the drawing (inside an earring; also the white of an eye) */
	holes: boolean;
	/** loose specks smaller than this many pixels are cleared (0: none) */
	crumbs: number;
	/** which edges the clearing starts from: top, right, bottom, left (default all). Off: a drawing that touches that
	 *  edge (a T-shirt cut by the frame) keeps its background-coloured parts (v3.30.2) */
	edges?: readonly boolean[];
};

/**
 * Background removal, no AI (v3.30.0; options v3.30.2). A flood fill from the edge clears what is within the tolerance
 * of the background colour (with `holes`, from every pixel of the background colour too). Between half and all of the
 * tolerance, alpha ramps down and the colour is un-mixed from the background, so antialiased edges keep no halo. Then
 * loose specks (8-connected groups of visible pixels under `crumbs` px) are cleared: the crumbs a scan leaves behind.
 */
export function cutBackground(d: Uint8ClampedArray, w: number, h: number, bg: Background | null, o: CutOptions): Uint8ClampedArray<ArrayBuffer> {
	const out = new Uint8ClampedArray(d.length);
	out.set(d);
	if (bg && o.tolerance !== null) {
		const t2 = o.tolerance, t1 = t2 * .5, c = bg.rgb;
		const dist = (i: number) => Math.hypot(d[i * 4] - c[0], d[i * 4 + 1] - c[1], d[i * 4 + 2] - c[2]) / 255;
		const seen = new Uint8Array(w * h);
		const stack: number[] = [];
		const push = (i: number) => { if (!seen[i] && d[i * 4 + 3] > 0 && dist(i) < t2) stack.push(i); seen[i] = 1; };
		const [top, right, bottom, left] = o.edges ?? [true, true, true, true];
		for (let x = 0; x < w; x++) { if (top) push(x); if (bottom) push((h - 1) * w + x); }
		for (let y = 0; y < h; y++) { if (left) push(y * w); if (right) push(y * w + w - 1); }
		if (o.holes) for (let i = 0; i < w * h; i++) if (!seen[i] && d[i * 4 + 3] > 0 && dist(i) < t1) { seen[i] = 1; stack.push(i); }
		while (stack.length) {
			const i = stack.pop()!;
			const a = Math.min(1, Math.max(0, (dist(i) - t1) / (t2 - t1)));
			const k = a * a * (3 - 2 * a);
			const p = i * 4;
			out[p + 3] = Math.round(d[p + 3] * k);
			if (k > 0) for (let ch = 0; ch < 3; ch++) out[p + ch] = c[ch] + (d[p + ch] - c[ch]) / k;
			const x = i % w, y = (i - x) / w;
			if (x > 0) push(i - 1);
			if (x < w - 1) push(i + 1);
			if (y > 0) push(i - w);
			if (y < h - 1) push(i + w);
		}
	}
	if (o.crumbs > 0) clearCrumbs(out, w, h, o.crumbs);
	return out;
}

// Visible = alpha over 24: a ramped edge pixel joins its shape, an almost clear one does not hold a speck together.
// Almost clear pixels (a JPEG's ringing around a speck) go too, unless they touch a shape that stays.
function clearCrumbs(d: Uint8ClampedArray, w: number, h: number, under: number): void {
	const label = new Int32Array(w * h);
	const kept: boolean[] = [false];
	const stack: number[] = [], group: number[] = [];
	let id = 0;
	for (let s = 0; s < w * h; s++) {
		if (label[s] || d[s * 4 + 3] <= 24) continue;
		id++;
		group.length = 0;
		label[s] = id; stack.push(s);
		while (stack.length) {
			const i = stack.pop()!;
			if (group.length <= under) group.push(i);
			const x = i % w, y = (i - x) / w;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				const nx = x + dx, ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
				const j = ny * w + nx;
				if (!label[j] && d[j * 4 + 3] > 24) { label[j] = id; stack.push(j); }
			}
		}
		kept[id] = group.length >= under;
		if (!kept[id]) for (const i of group) d[i * 4 + 3] = 0;
	}
	for (let i = 0; i < w * h; i++) {
		if (label[i] || d[i * 4 + 3] === 0) continue;
		const x = i % w, y = (i - x) / w;
		let near = false;
		for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
			const nx = x + dx, ny = y + dy;
			if (nx >= 0 && ny >= 0 && nx < w && ny < h && kept[label[ny * w + nx]]) { near = true; break; }
		}
		if (!near) d[i * 4 + 3] = 0;
	}
}

/** The box (px) of the picture's visible pixels (alpha over 24, as for specks), or null when nothing is visible. */
export function visibleBox(d: Uint8ClampedArray, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
	let x0 = w, y0 = h, x1 = -1, y1 = -1;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		if (d[(y * w + x) * 4 + 3] <= 24) continue;
		if (x < x0) x0 = x;
		if (x > x1) x1 = x;
		if (y < y0) y0 = y;
		if (y > y1) y1 = y;
	}
	return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * The world corners (TL, TR, BR, BL) of a part of a picture: `from` is the part of the source the corners show now,
 * `to` the part they should show (both in source px). Corners form a parallelogram, so the map is affine and can
 * reach outside `from` (a re-cut that uncrops).
 */
export function cropCorners(corners: readonly Point[], from: Rect, to: Rect): Point[] {
	const [tl, tr, , bl] = corners;
	const at = (x: number, y: number): Point => {
		const u = (x - from.x) / from.w, v = (y - from.y) / from.h;
		return { x: tl.x + (tr.x - tl.x) * u + (bl.x - tl.x) * v, y: tl.y + (tr.y - tl.y) * u + (bl.y - tl.y) * v };
	};
	return [at(to.x, to.y), at(to.x + to.w, to.y), at(to.x + to.w, to.y + to.h), at(to.x, to.y + to.h)];
}

export type Rect = { x: number; y: number; w: number; h: number };

/** Automatic background removal with the default options, or null when the edge has no clear background colour. */
export function removeBackground(d: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray<ArrayBuffer> | null {
	const bg = findBackground(d, w, h);
	return bg ? cutBackground(d, w, h, bg, { tolerance: bg.auto, holes: false, crumbs: 0 }) : null;
}
