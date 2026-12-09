// Canvas utility functions extracted from StrataCanvas.tsx
import { seededRandom, INK_TEXTURE_SEED, GRAIN_NOISE_SEED } from './seededRandom';

// `cell` = physical px per noise pixel (renderScale in an HQ export): the grain keeps its on-screen size.
export const createNoise = (w: number, h: number, alpha = 100, scale = 2, density = 0.45, cell = 1, random: () => number = Math.random) => {
	if (w <= 0 || h <= 0) return null;
	const nw = Math.ceil(w / scale), nh = Math.ceil(h / scale);
	const nc = document.createElement('canvas'); nc.width = nw; nc.height = nh;
	const nCtx = nc.getContext('2d'); if (!nCtx) return null;
	const iData = nCtx.createImageData(nw, nh), buffer = new Uint32Array(iData.data.buffer);
	for (let i = 0; i < buffer.length; i++) if (random() < density) buffer[i] = (alpha << 24) | 0;
	nCtx.putImageData(iData, 0, 0);
	if (cell === 1) return nc;
	const up = document.createElement('canvas'); up.width = Math.ceil(nw * cell); up.height = Math.ceil(nh * cell);
	const uCtx = up.getContext('2d'); if (!uCtx) return null;
	uCtx.imageSmoothingEnabled = false;
	uCtx.drawImage(nc, 0, 0, up.width, up.height);
	return up;
};

// The ink texture (the pattern composeLayer lays on every layer) and the grain noise, each under its own fixed seed
// (v3.28.5): the same in the live view, in every export and at any size, so two exports of a drawing are the same file.
// The ink texture uses seed 1, as the Lab's renderDior({ seed: 1 }). Before, both came from Math.random on every resize.
// v3.29.4 (Moisés, variant C): the ink texture is organic, not binary pixel noise upscaled nearest (the «checkerboard»
// in flat colour at HQ and in the Lab). Periodic value noise in two octaves (lattice 1 and 2.5 logical px) evaluated at
// every physical px of the 256·cell tile: the same film-density variation at any renderScale, mean darkening as before.
const INK_SIZE = 256, INK_MAX_ALPHA = 9;
let inkCache: { cell: number; canvas: HTMLCanvasElement } | null = null;

const inkLattice = (n: number, random: () => number) => Float32Array.from({ length: n * n }, () => random());

const valueNoise = (g: Float32Array, n: number, x: number, y: number) => {
	const xi = Math.floor(x), yi = Math.floor(y);
	const fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
	const x0 = xi % n, y0 = yi % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
	const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 * n + x0], d = g[y1 * n + x1];
	return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
};

export const createInkTexture = (cell = 1) => {
	if (inkCache && inkCache.cell === cell) return inkCache.canvas;
	const random = seededRandom(INK_TEXTURE_SEED);
	const n1 = INK_SIZE, n2 = Math.round(INK_SIZE / 2.5);
	const g1 = inkLattice(n1, random), g2 = inkLattice(n2, random);
	const P = Math.ceil(INK_SIZE * cell);
	const c = document.createElement('canvas'); c.width = P; c.height = P;
	const ctx = c.getContext('2d'); if (!ctx) return null;
	const img = ctx.createImageData(P, P), data = img.data;
	for (let y = 0; y < P; y++) {
		const v = (y + 0.5) / P;
		for (let x = 0; x < P; x++) {
			const u = (x + 0.5) / P;
			const f = 0.65 * valueNoise(g1, n1, u * n1, v * n1) + 0.35 * valueNoise(g2, n2, u * n2, v * n2);
			data[(y * P + x) * 4 + 3] = Math.round(INK_MAX_ALPHA * Math.max(0, Math.min(1, (f - 0.5) * 2.6 + 0.5)));
		}
	}
	ctx.putImageData(img, 0, 0);
	inkCache = { cell, canvas: c };
	return c;
};
export const createGrainNoise = (w: number, h: number, cell = 1) => createNoise(w, h, 100, 2, 0.45, cell, seededRandom(GRAIN_NOISE_SEED));

export const drawSmoothLine =(context: CanvasRenderingContext2D, points: { x: number, y: number }[]) => {
	if (points.length < 2) return;
	context.beginPath();
	context.moveTo(points[0].x, points[0].y);
	for (let i = 1; i < points.length - 1; i++) {
		const xc = (points[i].x + points[i + 1].x) / 2, yc = (points[i].y + points[i + 1].y) / 2;
		context.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
	}
	context.lineTo(points[points.length - 1].x, points[points.length - 1].y);
};

// Draw without smoothing - for uniform line strokes to maintain exact width
export const drawStraightLine = (context: CanvasRenderingContext2D, points: { x: number, y: number }[]) => {
	if (points.length < 2) return;
	context.beginPath();
	context.moveTo(points[0].x, points[0].y);
	for (let i = 1; i < points.length; i++) {
		context.lineTo(points[i].x, points[i].y);
	}
};
