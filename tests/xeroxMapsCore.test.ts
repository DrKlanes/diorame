// Super Riso · Fotocopia — the zone maps' arithmetic (xeroxMapsCore.ts, v3.29.4), pinned byte for byte. It runs on the main
// thread AND in a worker and must give the same bytes in both (and the same as the Lab's regionMaps): a SHA-256 of what
// regionCore returns, for a synthetic frame, in «fill» mode (white-gaps zones from the line art) and «keys» mode (colour
// patches matched to the marker inks). If the maths is changed ON PURPOSE, regenerate the hashes in the same commit and say so.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { regionCore, mapSize, type MapOpts } from '../src/components/strata/canvas/superRiso/xeroxMapsCore';

const W = 96, H = 72;

// Deterministic RGBA: white paper; black line-art frames (a ring, a box, a bar); with `patches`, flat colour inside two of them
// (keys mode matches those to the marker inks, and a round patch would read as the default orientation, so they are elongated;
// fill mode reads everything darker than the paper as line, so it gets none).
const frame = (patches = false) => {
	const d = new Uint8ClampedArray(W * H * 4).fill(255);
	const put = (x: number, y: number, r: number, g: number, b: number) => { const i = (y * W + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; };
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const ring = Math.abs(Math.hypot(x - 24, y - 36) - 18) < 1.2;
		const box = (x >= 52 && x <= 88 && (y === 8 || y === 40)) || (y >= 8 && y <= 40 && (x === 52 || x === 88));
		const bar = x >= 52 && x <= 88 && y >= 54 && y <= 57;
		if (ring || box || bar) put(x, y, 20, 20, 24);
		else if (!patches) continue;
		else if (((x - 24) / 15) ** 2 + ((y - 36) / 5) ** 2 < 1) put(x, y, 255, 72, 94);                // a flat ellipse: orientation 0°
		else if (y > 10 && y < 38 && x - 0.8 * (y - 10) > 56 && x - 0.8 * (y - 10) < 66) put(x, y, 0, 120, 191); // a slanted bar
	}
	return d;
};

const sha = (m: ReturnType<typeof regionCore>) => {
	const h = createHash('sha256');
	h.update(Buffer.from([m.w, m.h, m.oriW, m.oriH, m.rows]));
	if (m.ids) h.update(Buffer.from(m.ids.buffer, m.ids.byteOffset, m.ids.byteLength));
	h.update(Buffer.from(m.ori.buffer, m.ori.byteOffset, m.ori.byteLength));
	return h.digest('hex');
};

const base: MapOpts = { keys: ['#ff4860', '#0078bf', '#ffe800'], srcPaper: [1, 1, 1], fill: false, nk: 3, cover: 1, seed: 7 };

describe('Fotocopia zone maps (regionCore): fixed fingerprints', () => {
	it('fill mode: the ids and ori maps of a synthetic frame', () => {
		const m = regionCore(frame(), W, H, { ...base, fill: true });
		expect(m.ids).not.toBeNull();
		expect([m.w, m.h, m.oriW, m.oriH, m.rows]).toEqual([W, H, 3 * 48, 3 * 36, 3]);
		expect(new Set(Array.from({ length: W * H }, (_, i) => m.ids![i * 4])).size).toBeGreaterThan(1); // the frame really made zones
		expect(sha(m)).toBe('1ffd7355cc4148d9ff5e4690e815881099f9f2f916cdda1054aa98c2f881affb');
	});

	it('keys mode: the ori map of the same frame, matched to the marker inks (no ids)', () => {
		const m = regionCore(frame(true), W, H, base);
		expect(m.ids).toBeNull();
		expect(m.rows).toBe(3);
		expect(new Set(Array.from({ length: m.ori.length / 4 }, (_, i) => m.ori[i * 4] * 256 + m.ori[i * 4 + 1])).size).toBeGreaterThan(1); // patches were found
		expect(sha(m)).not.toBe(sha(regionCore(frame(false), W, H, base)));
		expect(sha(m)).toBe('89b25c3ec6cda738448052751f3487c15e65364dae598a56a929d7a526ab86db');
	});

	it('is deterministic, and the seed matters in fill mode only', () => {
		const a = sha(regionCore(frame(), W, H, { ...base, fill: true, cover: 0.5 }));
		expect(sha(regionCore(frame(), W, H, { ...base, fill: true, cover: 0.5 }))).toBe(a);
		expect(sha(regionCore(frame(), W, H, { ...base, fill: true, cover: 0.5, seed: 8 }))).not.toBe(a);
		expect(sha(regionCore(frame(true), W, H, { ...base, seed: 8 }))).toBe(sha(regionCore(frame(true), W, H, base)));
	});

	it('mapSize: 1024 px max side in fill mode, 560 otherwise, never below 8, never upscaled', () => {
		expect(mapSize(2048, 1024, true)).toEqual([1024, 512]);
		expect(mapSize(2048, 1024, false)).toEqual([560, 280]);
		expect(mapSize(400, 300, true)).toEqual([400, 300]);
		expect(mapSize(1000, 3, false)).toEqual([560, 8]);
	});
});

// Lab v23.46 (v3.29.14): «white gaps» dealt STABLY (stable: true), the Lab's regionMaps 1:1. The deal is fixed per position; a colour
// added to the box only changes the gaps it wins (rendezvous); neighbours (gaps on both sides of a line, diagonals included) do
// not repeat a colour if the box allows; «Huecos coloreados» drops the small gaps first. The old random path (stable absent) is
// pinned by the fingerprints above.
describe('Fotocopia white gaps, stable deal (Lab v23.46)', () => {
	const GW = 160, GH = 120, BOX = ['#ff4860', '#0078bf', '#ffe800', '#00a95c', '#765ba7', '#ff6c2f'];
	// dense: 8 × 6 cells sharing their lines (every cell has neighbours); sparse: 8 × 6 boxes apart (the open paper between them is
	// the background, never coloured, so no cell has a neighbour and only the rendezvous decides).
	const grid = (sparse: boolean) => {
		const d = new Uint8ClampedArray(GW * GH * 4).fill(255);
		for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
			const u = x % 20, v = y % 20;
			const ln = sparse ? (u >= 3 && u <= 16 && v >= 3 && v <= 16 && (u < 5 || u > 14 || v < 5 || v > 14)) : (u < 2 || v < 2 || x === GW - 1 || y === GH - 1);
			if (ln) { const i = (y * GW + x) * 4; d[i] = d[i + 1] = d[i + 2] = 20; }
		}
		return d;
	};
	const deal = (sparse: boolean, o: Partial<MapOpts>) => {
		const nk = o.nk ?? 3, ids = regionCore(grid(sparse), GW, GH, { keys: [], srcPaper: [1, 1, 1], fill: true, nk, cover: 1, seed: 1, stable: true, boxHex: BOX.slice(0, nk), ...o }).ids!;
		const at = (r: number, c: number) => ids[((r * 20 + 10) * GW + c * 20 + 10) * 4] / 36 - 1;   // the marker index, -1 = white
		return Array.from({ length: 6 }, (_, r) => Array.from({ length: 8 }, (_, c) => at(r, c)));
	};
	it('is deterministic', () => { expect(deal(false, {})).toEqual(deal(false, {})); });
	it('a colour added to the box only changes the gaps it wins', () => {
		const a = deal(true, { nk: 3 }).flat(), b = deal(true, { nk: 4 }).flat();
		const changed = a.filter((v, i) => v !== b[i]).length;
		expect(a.every(v => v >= 0)).toBe(true);
		a.forEach((v, i) => { if (v !== b[i]) expect(b[i]).toBe(3); });
		expect(changed).toBeGreaterThan(0);
		expect(changed).toBeLessThan(a.length / 2);
	});
	it('neighbouring gaps do not repeat a colour when the box allows', () => {
		const g = deal(false, { nk: 6 }); let clash = 0;
		for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
			expect(g[r][c]).toBeGreaterThanOrEqual(0);
			if (c < 7 && g[r][c] === g[r][c + 1]) clash++; if (r < 5 && g[r][c] === g[r + 1][c]) clash++;
		}
		expect(clash).toBe(0);
	});
	it('a lower cover leaves gaps white', () => {
		const n = deal(false, { cover: .5 }).flat().filter(v => v < 0).length;
		expect(n).toBeGreaterThan(15); expect(n).toBeLessThan(33);
	});
});
