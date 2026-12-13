// Super Riso · Fotocopia — the zone maps' arithmetic, without the DOM (v3.29.4): xeroxMaps.ts reads the pixels and makes the
// canvases; this runs on the main thread (exports, the first live map) or in xeroxMaps.worker.ts (live refreshes in motion).
// The body is the lab's regionMaps ported 1:1 (v3.26.104 / Lab v23.18), moved here unchanged except for its inputs and outputs:
// RGBA arrays instead of ImageData / canvases. Same code in both threads: the same bytes (checked against v3.29.3).

import { oklab, hex2rgb, rng, type RGB } from './inks';

/** stable, boxHex (Lab v23.46): «white gaps» dealt stably (rendezvous by position), neighbours differ, small gaps first to go. */
export type MapOpts = { keys: string[]; srcPaper: RGB; fill: boolean; nk: number; cover: number; seed: number; stable?: boolean; boxHex?: string[] | null };

// the same colour twice in the box is not mistaken for one (Lab BOXdup)
const boxDup = (b: string[] | null | undefined, j: number) => { if (!b) return 0; const hx = String(b[j]).toLowerCase(); let n = 0; for (let i = 0; i < j; i++) if (String(b[i]).toLowerCase() === hx) n++; return n; };
/** ids: w × h RGBA (fill mode only); ori: oriW × oriH RGBA, rows = markers (XCOLOR's uOriRows). */
export type MapsData = { w: number; h: number; ids: Uint8ClampedArray | null; ori: Uint8ClampedArray; oriW: number; oriH: number; rows: number };

export const mapSize = (W0: number, H0: number, fill: boolean): [number, number] => {
	const maxSide = fill ? 1024 : 560, sc = Math.min(1, maxSide / Math.max(W0, H0));
	return [Math.max(8, Math.round(W0 * sc)), Math.max(8, Math.round(H0 * sc))];
};

/** oklab of the byte colour (r, g, b), memoised for one map (v3.31.0): a drawing has few colours and the CINEMA video computes
 *  the map on every frame. The same function on the same bytes: the same doubles. */
const oklabMemo = () => {
	const cache = new Map<number, RGB>(); let lastKey = -1, last: RGB = [0, 0, 0];
	return (r: number, g: number, b: number): RGB => {
		const key = (r << 16) | (g << 8) | b;
		if (key === lastKey) return last;
		let L = cache.get(key);
		if (!L) { L = oklab([r / 255, g / 255, b / 255]); cache.set(key, L); }
		lastKey = key; last = L;
		return L;
	};
};

export function regionCore(d: Uint8ClampedArray, w: number, h: number, { keys, srcPaper, fill, nk, cover, seed, stable = false, boxHex = null }: MapOpts): MapsData {
	const P = oklab(srcPaper), okb = oklabMemo();
	const id = new Int8Array(w * h).fill(-1), N = w * h;
	if (!fill) {
		const MK = keys.map(hx => oklab(hex2rgb(hx)));
		for (let i = 0; i < N; i++) {
			const L = okb(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); const dp = Math.hypot(L[0] - P[0], L[1] - P[1], L[2] - P[2]), ch = Math.hypot(L[1], L[2]);
			if (!(dp > .08 && (L[0] > .32 || ch > .12))) continue; let bi = -1, bd = 1e9;
			for (let k = 0; k < MK.length; k++) { const e0 = (MK[k][0] - L[0]) * .6, e1 = MK[k][1] - L[1], e2 = MK[k][2] - L[2]; const dd = e0 * e0 + e1 * e1 + e2 * e2; if (dd < bd) { bd = dd; bi = k; } }
			if (bd < .045) id[i] = bi;
		}
	} else {
		// line = everything clearly darker than the paper; grown 1 px to close small gaps in the stroke
		const line = new Uint8Array(N); for (let i = 0; i < N; i++) { const L = okb(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); line[i] = (P[0] - L[0]) > .14 ? 1 : 0; }
		const ln = new Uint8Array(line); for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
			if (!line[py * w + px]) continue; const i = py * w + px;
			if (px > 0) ln[i - 1] = 1; if (px < w - 1) ln[i + 1] = 1; if (py > 0) ln[i - w] = 1; if (py < h - 1) ln[i + w] = 1;
		}
		const comp = new Int32Array(N).fill(-1), stack = new Int32Array(N); const R = rng((seed | 0) * 977 + 13); let nc = 0;
		const minA = Math.max(6, N * .00012); const regs: { c: number; mem: number[]; n: number; cx: number; cy: number }[] = [];
		for (let s0 = 0; s0 < N; s0++) {
			if (ln[s0] || comp[s0] >= 0) continue; let sp = 0; stack[sp++] = s0; comp[s0] = nc; const mem: number[] = []; let edge = false;
			while (sp) {
				const p = stack[--sp]; mem.push(p); const px = p % w, py = (p / w) | 0; if (px === 0 || py === 0 || px === w - 1 || py === h - 1) edge = true;
				if (px > 0 && !ln[p - 1] && comp[p - 1] < 0) { comp[p - 1] = nc; stack[sp++] = p - 1; } if (px < w - 1 && !ln[p + 1] && comp[p + 1] < 0) { comp[p + 1] = nc; stack[sp++] = p + 1; }
				if (py > 0 && !ln[p - w] && comp[p - w] < 0) { comp[p - w] = nc; stack[sp++] = p - w; } if (py < h - 1 && !ln[p + w] && comp[p + w] < 0) { comp[p + w] = nc; stack[sp++] = p + w; }
			}
			nc++;
			if (stable) {
				if (mem.length < minA || (edge && mem.length > N * .05)) continue; let sx = 0, sy = 0; for (const p of mem) { sx += p % w; sy += (p / w) | 0; }
				regs.push({ c: nc - 1, mem, n: mem.length, cx: sx / mem.length / w, cy: sy / mem.length / h }); continue;
			}
			const r1 = R(), r2 = R();
			if (mem.length < minA) continue;                       // crumbs between lines: nobody colours them
			if (edge && mem.length > N * .05) continue;            // the open background (touching the border) stays white
			if (r1 > cover) continue;                              // not everything gets coloured: it is chosen
			const k = Math.min(nk - 1, Math.floor(r2 * nk)); for (const p of mem) id[p] = k;
		}
		// Lab v23.46 · STABLE deal: (1) each gap ranks the box colours by a fixed random of its position, the seed and the colour itself
		// (rendezvous): a new colour only changes the gaps it wins, the rest stay; (2) neighbours (gaps on both sides of a line) do not
		// repeat a colour if the box allows; (3) «Huecos coloreados» drops the small gaps first (area order). The line is the same as always.
		if (stable && regs.length) {
			const adj = new Map<number, Set<number>>(), addA = (a: number, b: number) => { if (a !== b) { let t = adj.get(a); if (!t) adj.set(a, t = new Set()); t.add(b); } };
			for (let py = 3; py < h - 3; py += 2) for (let px = 3; px < w - 3; px += 2) {
				const i = py * w + px; if (!ln[i]) continue; const seen: number[] = [];
				for (let dy = -3; dy <= 3; dy += 3) for (let dx = -3; dx <= 3; dx += 3) { const j = i + dy * w + dx, c = comp[j]; if (c >= 0 && !ln[j] && !seen.includes(c)) seen.push(c); }
				for (const a of seen) for (const b of seen) addA(a, b);
			}
			regs.sort((a, b) => b.n - a.n || a.c - b.c); const keep = Math.round(regs.length * cover);
			const hsh = (x: number, y: number, str: string) => {
				let v = Math.imul((x * 4096 | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((y * 4096 | 0) + (seed | 0) * 7919, 0xc2b2ae35);
				for (let i = 0; i < str.length; i++) v = Math.imul(v ^ str.charCodeAt(i), 0x27d4eb2d); v ^= v >>> 15; return (v >>> 0) / 4294967296;
			};
			const BOX = (boxHex && boxHex.length ? boxHex : Array.from({ length: nk }, (_, j) => '#' + j)).slice(0, nk).map((hx, j) => hx.toLowerCase() + '·' + boxDup(boxHex, j)), got = new Map<number, number>();
			regs.forEach((r, ri) => {
				if (ri >= keep) return;
				const cx = Math.round(r.cx * 40) / 40, cy = Math.round(r.cy * 40) / 40;   // the position, to 1/40 of the image: a pixel more or less does not move it
				const pref = BOX.map((k, j) => [hsh(cx, cy, k), j] as [number, number]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
				const nb = adj.get(r.c), used = new Set<number>(); if (nb) for (const c of nb) { const v = got.get(c); if (v !== undefined) used.add(v); }
				let k = pref.find(j => !used.has(j)); if (k === undefined) k = pref[0];
				got.set(r.c, k); for (const p of r.mem) id[p] = k;
			});
		}
		// the colour goes under the line (the toner covers it): no white slits between colour and line
		for (let it = 0; it < 3; it++) {
			const prev = new Int8Array(id);
			for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
				const i = py * w + px; if (prev[i] >= 0 || !ln[i]) continue;
				const v = px > 0 && prev[i - 1] >= 0 ? prev[i - 1] : px < w - 1 && prev[i + 1] >= 0 ? prev[i + 1] : py > 0 && prev[i - w] >= 0 ? prev[i - w] : py < h - 1 && prev[i + w] >= 0 ? prev[i + w] : -1;
				if (v >= 0) id[i] = v;
			}
		}
	}
	let ids: Uint8ClampedArray | null = null;
	if (fill) {
		ids = new Uint8ClampedArray(N * 4);
		for (let i = 0; i < N; i++) { ids[i * 4] = (id[i] + 1) * 36; ids[i * 4 + 3] = 255; }
	}
	const lab = new Int32Array(N).fill(-1), out = { data: new Uint8ClampedArray(N * 4) }, stack = new Int32Array(N);
	for (let i = 0; i < N; i++) { out.data[i * 4] = 255; out.data[i * 4 + 1] = 128; out.data[i * 4 + 2] = 0; out.data[i * 4 + 3] = 255; }
	let nl = 0; const csz: number[] = [];
	for (let s0 = 0; s0 < N; s0++) {
		if (id[s0] < 0 || lab[s0] >= 0) continue; const col = id[s0]; let sp = 0; stack[sp++] = s0; lab[s0] = nl; const mem: number[] = [];
		let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
		while (sp) {
			const p = stack[--sp]; mem.push(p); const px = p % w, py = (p / w) | 0; n++; sx += px; sy += py; sxx += px * px; syy += py * py; sxy += px * py;
			if (px > 0 && id[p - 1] === col && lab[p - 1] < 0) { lab[p - 1] = nl; stack[sp++] = p - 1; } if (px < w - 1 && id[p + 1] === col && lab[p + 1] < 0) { lab[p + 1] = nl; stack[sp++] = p + 1; }
			if (py > 0 && id[p - w] === col && lab[p - w] < 0) { lab[p - w] = nl; stack[sp++] = p - w; } if (py < h - 1 && id[p + w] === col && lab[p + w] < 0) { lab[p + w] = nl; stack[sp++] = p + w; }
		}
		nl++; csz.push(n); if (n < 6) continue;
		const mx = sx / n, my = sy / n, cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my;
		const th = .5 * Math.atan2(2 * cxy, cxx - cyy); const tr = cxx + cyy, det = cxx * cyy - cxy * cxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
		const l1 = tr / 2 + disc, l2 = Math.max(1e-6, tr / 2 - disc); const asp = Math.sqrt(l2 / l1);          // 1 = round, 0 = a line
		const wAl = Math.max(0, Math.min(1, (.62 - asp) / .3));
		const Rr = Math.round(127.5 + 127.5 * Math.cos(2 * th)), G = Math.round(127.5 + 127.5 * Math.sin(2 * th)), B = Math.round(255 * wAl);
		for (const p of mem) { out.data[p * 4] = Rr; out.data[p * 4 + 1] = G; out.data[p * 4 + 2] = B; }
	}
	// Lab v23.18 · orientation PER COLOUR and without cells. It used to be one map (every patch of every colour, grown 2 px) read
	// with NEAREST: strokes that left their patch read the orientation of the neighbouring patch, of another colour or the default,
	// cell by cell (0.5 mm): a mosaic of blocks. Now, for each marker k, each texel carries the orientation of the nearest patch of
	// ITS colour (crumbs under ~0.04 % of the image inherit, they do not rule), and beside it the next nearest one and the distance
	// to the bisector between both: the shader decides the seam with that distance, interpolated, not with the grid. Canvas: 3
	// columns (mine, the other, distance in texels ×60) × nk rows (__srOriRows). At half resolution (≤ 280 texels): the seam does
	// not come from the cell but from the interpolated distance, and the map stays cheap. A texel is a seed if any of its 4 children is.
	const w2 = (w + 1) >> 1, h2 = (h + 1) >> 1, N2 = w2 * h2;
	const nkT = Math.max(1, Math.min(6, fill ? nk : keys.length)), minA = Math.max(6, Math.round(N * .0004));
	const oriW = 3 * w2, oriH = nkT * h2, td = new Uint8ClampedArray(oriW * oriH * 4), DEF = (255 << 16) | (128 << 8);
	const cl = new Int32Array(N2), sx1 = new Int16Array(N2), sy1 = new Int16Array(N2), d1 = new Float32Array(N2), near = new Uint8Array(N2), nr2 = new Uint8Array(N2), M = 8;
	const t32 = new Uint32Array(td.buffer), pk = (v: number) => (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0, DEFp = pk(DEF), D4 = (255 << 24 | 240) >>> 0;
	const bx0 = new Array<number>(nkT).fill(w2), bx1 = new Array<number>(nkT).fill(-1), by0 = new Array<number>(nkT).fill(h2), by1 = new Array<number>(nkT).fill(-1);
	for (let py = 0, i = 0; py < h; py++) for (let px = 0; px < w; px++, i++) {
		const k = id[i]; if (k < 0 || k >= nkT) continue; const qx = px >> 1, qy = py >> 1;
		if (qx < bx0[k]) bx0[k] = qx; if (qx > bx1[k]) bx1[k] = qx; if (qy < by0[k]) by0[k] = qy; if (qy > by1[k]) by1[k] = qy;
	}
	const ori = (i: number) => (out.data[i * 4] << 16) | (out.data[i * 4 + 1] << 8) | out.data[i * 4 + 2];
	for (let k = 0; k < nkT; k++) {
		// outside this marker's box (its texels + 8) it does not paint: default orientation, no seam
		for (let py = 0; py < h2; py++) { const r = (k * h2 + py) * 3 * w2; t32.fill(DEFp, r, r + 2 * w2); t32.fill(D4, r + 2 * w2, r + 3 * w2); }
		if (bx1[k] < 0) continue;
		const x0 = Math.max(0, bx0[k] - M), x1 = Math.min(w2 - 1, bx1[k] + M), y0 = Math.max(0, by0[k] - M), y1 = Math.min(h2 - 1, by1[k] + M); let any = false;
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
			const i = py * w2 + px; cl[i] = -1; d1[i] = 1e9; near[i] = 0;
			for (let c = 0; c < 4 && cl[i] < 0; c++) {
				const fx = 2 * px + (c & 1), fy = 2 * py + (c >> 1); if (fx >= w || fy >= h) continue; const j = fy * w + fx;
				if (id[j] === k && csz[lab[j]] >= minA) { cl[i] = ori(j); sx1[i] = px; sy1[i] = py; d1[i] = 0; any = true; }
			}
		}
		if (!any) continue;
		// the nearest patch (Euclidean distance to the seed texel, propagated in one forward and one backward sweep)
		const relax = (i: number, px: number, py: number, j: number) => {
			if (cl[j] < 0) return; const ex = px - sx1[j], ey = py - sy1[j], dd = ex * ex + ey * ey;
			if (dd < d1[i]) { d1[i] = dd; cl[i] = cl[j]; sx1[i] = sx1[j]; sy1[i] = sy1[j]; }
		};
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
			const i = py * w2 + px;
			if (px > x0) { relax(i, px, py, i - 1); if (py > y0) relax(i, px, py, i - w2 - 1); } if (py > y0) { relax(i, px, py, i - w2); if (px < x1) relax(i, px, py, i - w2 + 1); }
		}
		for (let py = y1; py >= y0; py--) for (let px = x1; px >= x0; px--) {
			const i = py * w2 + px;
			if (px < x1) { relax(i, px, py, i + 1); if (py < y1) relax(i, px, py, i + w2 + 1); } if (py < y1) { relax(i, px, py, i + w2); if (px > x0) relax(i, px, py, i + w2 - 1); }
		}
		// only the texels within 3 of a seam look for the other patch (label edge grown 3 texels, by rows and columns)
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
			const i = py * w2 + px;
			if ((px < x1 && cl[i + 1] !== cl[i]) || (py < y1 && cl[i + w2] !== cl[i])) { near[i] = 1; if (px < x1) near[i + 1] = 1; if (py < y1) near[i + w2] = 1; }
		}
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { let m = 0; for (let d = -3; d <= 3 && !m; d++) { const qx = px + d; if (qx >= x0 && qx <= x1) m = near[py * w2 + qx]; } nr2[py * w2 + px] = m; }
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { let m = 0; for (let d = -3; d <= 3 && !m; d++) { const qy = py + d; if (qy >= y0 && qy <= y1) m = nr2[qy * w2 + px]; } near[py * w2 + px] = m; }
		for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
			const i = py * w2 + px, A = cl[i] >= 0 ? cl[i] : DEF;
			// the other nearest patch with ANOTHER orientation, among the neighbours up to 3 texels: distance to the bisector
			let B = A, sg = 4;
			if (near[i] && cl[i] >= 0) {
				let best = 1e9;
				for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
					const qx = px + dx, qy = py + dy; if (qx < x0 || qy < y0 || qx > x1 || qy > y1) continue; const j = qy * w2 + qx; if (cl[j] === A || cl[j] < 0) continue;
					const ax = sx1[i] - px, ay = sy1[i] - py, bx = sx1[j] - px, by = sy1[j] - py, ab = Math.hypot(sx1[j] - sx1[i], sy1[j] - sy1[i]);
					if (ab < 1e-3) continue; const dl = (bx * bx + by * by - ax * ax - ay * ay) / (2 * ab); if (dl < best) { best = dl; B = cl[j]; }
				}
				if (B !== A) sg = Math.min(4, Math.max(0, best));
			}
			const o = px + (k * h2 + py) * 3 * w2; t32[o] = pk(A); t32[o + w2] = pk(B); t32[o + 2 * w2] = (255 << 24 | Math.round(sg * 60)) >>> 0;
		}
	}
	return { w, h, ids, ori: td, oriW, oriH, rows: nkT };
}
