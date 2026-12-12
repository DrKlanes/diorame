// The lens mesh of an imported picture (v3.30.10): every screen pixel under the picture is painted by exactly ONE
// triangle. Until v3.30.9 each triangle's clip grew 0.6 px so neighbours overlapped; where the picture is
// semi-transparent the overlap was painted twice and the grid showed (dark background + glow, soft alpha).
//
// No canvas in Node: a fake context records each triangle's clip path and the test counts, for every pixel centre,
// how many clips hold it (nonzero winding). Inside the picture it must be 1, never 0 or 2. With the old clips
// (grown triangles) this fails at every seam.
import { describe, it, expect, vi } from 'vitest';
import type { Point, Shape } from '../src/types/strataTypes';

const IMG = { naturalWidth: 20, naturalHeight: 20 };
vi.mock('../src/utils/imageAssets', () => ({ decodedImage: () => IMG, readyImage: () => IMG }));
const { renderImageShape } = await import('../src/components/strata/canvas/renderImageShape');

type Poly = Point[];
function fakeCtx(W: number, H: number, scale: number) {
	const clips: Poly[][] = [];
	let path: Poly[] = [], sub: Poly | null = null;
	const ctx = {
		canvas: { width: W, height: H },
		globalCompositeOperation: 'source-over', imageSmoothingEnabled: true, imageSmoothingQuality: 'high',
		getTransform: () => ({ a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 }),
		save() {}, restore() {}, setTransform() {}, transform() {}, drawImage() {},
		beginPath() { path = []; sub = null; },
		moveTo(x: number, y: number) { sub = [{ x, y }]; path.push(sub); },
		lineTo(x: number, y: number) { sub?.push({ x, y }); },
		closePath() {},
		clip() { clips.push(path.map(p => p.slice())); },
	};
	return { ctx: ctx as unknown as CanvasRenderingContext2D, clips };
}

// Nonzero winding of (x, y) in a set of closed polygons.
function winding(polys: Poly[], x: number, y: number): number {
	let w = 0;
	for (const p of polys) for (let i = 0; i < p.length; i++) {
		const a = p[i], b = p[(i + 1) % p.length];
		if (a.y <= y) { if (b.y > y && (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y) > 0) w++; }
		else if (b.y <= y && (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y) < 0) w--;
	}
	return w;
}

function coverage(k: number, scale: number) {
	const W = 160, H = 160, cx = 80 / scale, cy = 80 / scale;
	const project = (x: number, y: number) => {
		// The app's lens (transformPoint.ts): f = 1 + k·r², with r² capped at 1/(3|k|) for k < 0 so it never folds.
		const dx = x - cx, dy = y - cy, r2 = (dx * dx + dy * dy) / (cx * cx);
		const s = 1 + k * (k < 0 ? Math.min(r2, 1 / (3 * -k)) : r2);
		return { x: cx + dx * s, y: cy + dy * s };
	};
	const o = 35 / scale, e = 90 / scale;
	const world: Point[] = [{ x: o, y: o }, { x: o + e, y: o }, { x: o + e, y: o + e }, { x: o, y: o + e }];
	const shape = { id: 'img', type: 'image', points: world, color: '#000', zIndex: 0, image: { id: 'a' } } as unknown as Shape;
	const { ctx, clips } = fakeCtx(W, H, scale);
	renderImageShape(ctx, shape, world.map(p => project(p.x, p.y)), null, 0, 0, { world, project });
	// Device pixels whose centre lies inside the projected picture (sampled along its bent outline).
	const outline: Point[] = [];
	const N = 64;
	const at = (u: number, v: number) => { const p = project(o + e * u, o + e * v); return { x: p.x * scale, y: p.y * scale }; };
	for (let i = 0; i < N; i++) outline.push(at(i / N, 0));
	for (let i = 0; i < N; i++) outline.push(at(1, i / N));
	for (let i = 0; i < N; i++) outline.push(at(1 - i / N, 1));
	for (let i = 0; i < N; i++) outline.push(at(0, 1 - i / N));
	let inside = 0, twice = 0, missed = 0;
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const px = x + 0.5, py = y + 0.5;
		const n = clips.reduce((s, c) => s + (winding(c, px, py) !== 0 ? 1 : 0), 0);
		const inPic = winding([outline], px, py) !== 0;
		if (inPic) inside++;
		if (n > 1) twice++;
		if (inPic && n === 0) missed++;
	}
	return { triangles: clips.length, inside, twice, missed };
}

describe('lens mesh of an imported picture (v3.30.10)', () => {
	it.each([[-0.5, 1], [0.3, 1], [-0.4, 1.5], [0.15, 2]])('k %s, DPR %s: one triangle per pixel, no gaps', (k, scale) => {
		const r = coverage(k, scale);
		expect(r.triangles).toBeGreaterThanOrEqual(32);
		expect(r.inside).toBeGreaterThan(4000);
		expect(r.twice).toBe(0);
		expect(r.missed).toBe(0);
	});
});
