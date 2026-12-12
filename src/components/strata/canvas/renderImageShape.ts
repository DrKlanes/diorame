import type { ImageAsset, Point, Shape } from '../../../types/strataTypes';
import { decodedImage, readyImage } from '../../../utils/imageAssets';

type Project = (x: number, y: number) => { x: number; y: number };
/** The picture's world corners and the layer's projection: lets a lens-distorted projection bend the picture. */
export type ImageMesh = { world: readonly Point[]; project: Project };

/** Cells per side of the mesh a distorted picture is drawn with (2 triangles each): one per MESH_CELL px of its
 *  on-screen diagonal, between MESH_MIN and MESH_MAX. The lens is smooth, so ~80 px chords follow it within a pixel. */
// MESH_MAX 24 → 12 in v3.30.5: half the cost with six 2048 px pictures under the strongest lens, no visible change.
const MESH_CELL = 80, MESH_MIN = 4, MESH_MAX = 12;
/** Largest chord error (px) the mesh may leave: a stronger bend gets more cells even on a small picture (v3.30.2). */
const CHORD_TOLERANCE = 0.3;
/** How far (px) an edge midpoint may land from the straight edge before the picture is drawn as a mesh. */
const BEND_TOLERANCE = 0.25;
/** Width (px) of the ring of cells around the picture where its border triangles paint its antialiased edge. */
const RING = 4;

/**
 * Paints an imported picture (v3.30.0) from its four projected corners (TL, TR, BR, BL). A layer's projection is affine
 * (scale, rotation, offset), so the picture is one drawImage under the matrix fitted to the corners: their mean edges,
 * exact for a parallelogram. When the projection bends (lens distortion in CINEMA and Plana: each point pushed by its
 * distance to the lens centre) and `mesh` is given, the picture is drawn as a grid of triangles (4–12 cells a side since v3.30.5, by its size on screen and how much it bends; v3.30.2: halved copies when it is drawn small; v3.30.10: each screen pixel painted by exactly one triangle) whose
 * vertices go through the same projection as the strokes, so it curves with them (v3.30.1). Erasers, draw inside /
 * behind and the ink texture act on it through the layer canvas, like on any shape.
 *
 * @param images the state's pictures, or null to paint only one already decoded
 * @returns whether something was painted (false while the picture decodes)
 */
export function renderImageShape(
	ctx: CanvasRenderingContext2D,
	shape: Shape,
	corners: readonly Point[],
	images: Readonly<Record<string, ImageAsset>> | null,
	offsetX = 0,
	offsetY = 0,
	mesh?: ImageMesh,
): boolean {
	const id = shape.image?.id;
	// With the state's map the decode starts here if needed; without it (gizmo box, ink scan) only a decoded picture paints.
	const img = !id ? null : images ? decodedImage(id, images[id]) : readyImage(id);
	if (!img || corners.length < 4) return false;
	const w = img.naturalWidth, h = img.naturalHeight;
	ctx.save();
	ctx.globalCompositeOperation = shape.isDrawBehind ? 'destination-over' : shape.isDrawInside ? 'source-atop' : 'source-over';
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	const bow = mesh && mesh.world.length >= 4 ? bend(corners, mesh) : 0;
	if (mesh && bow > BEND_TOLERANCE) {
		const diag = Math.max(Math.hypot(corners[2].x - corners[0].x, corners[2].y - corners[0].y), Math.hypot(corners[3].x - corners[1].x, corners[3].y - corners[1].y));
		// A chord over 1/n of a bow of `bow` px misses it by ~bow / n².
		const n = Math.max(Math.ceil(diag / MESH_CELL), Math.ceil(Math.sqrt(bow / CHORD_TOLERANCE)));
		drawMesh(ctx, img, w, h, mesh, offsetX, offsetY, Math.min(MESH_MAX, Math.max(MESH_MIN, n)), diag / Math.hypot(w, h), diag);
	}
	else {
		const [tl, tr, br, bl] = corners;
		const ux = ((tr.x - tl.x) + (br.x - bl.x)) / 2, uy = ((tr.y - tl.y) + (br.y - bl.y)) / 2;
		const vx = ((bl.x - tl.x) + (br.x - tr.x)) / 2, vy = ((bl.y - tl.y) + (br.y - tr.y)) / 2;
		const cx = (tl.x + tr.x + br.x + bl.x) / 4 + offsetX, cy = (tl.y + tr.y + br.y + bl.y) / 4 + offsetY;
		ctx.transform(ux / w, uy / w, vx / h, vy / h, cx - ux / 2 - vx / 2, cy - uy / 2 - vy / 2);
		ctx.drawImage(img, 0, 0, w, h);
	}
	ctx.restore();
	return true;
}

// Whether the projection bends the picture: the midpoints of its edges and its centre, projected, against where a
// straight (affine) projection of the corners would put them. Catches a lens centred on the picture too (its corners
// move symmetrically, its edges still bow).
// Returns the largest such gap in px.
function bend(corners: readonly Point[], mesh: ImageMesh): number {
	const W = mesh.world;
	const pairs: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]];
	let most = 0;
	for (const [a, b] of pairs) {
		const p = mesh.project((W[a].x + W[b].x) / 2, (W[a].y + W[b].y) / 2);
		const ex = (corners[a].x + corners[b].x) / 2, ey = (corners[a].y + corners[b].y) / 2;
		most = Math.max(most, Math.abs(p.x - ex), Math.abs(p.y - ey));
	}
	return most;
}

// Halved copies of each picture, so a picture drawn far smaller than its pixels samples a copy near its size on screen:
// drawImage of a sub-rectangle shrunk ×10 aliases and fades the cell's edges into seams (v3.30.2).
const mips = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>();
function mipFor(img: HTMLImageElement, scale: number): { src: CanvasImageSource; f: number } {
	let f = 1, src: CanvasImageSource = img, level = 0;
	while (scale < f / 2 && Math.min(img.naturalWidth, img.naturalHeight) * f / 2 >= 16) {
		let chain = mips.get(img);
		if (!chain) { chain = []; mips.set(img, chain); }
		if (!chain[level]) {
			const prev = level === 0 ? img : chain[level - 1];
			const c = document.createElement('canvas');
			c.width = Math.max(1, Math.round(img.naturalWidth * f / 2));
			c.height = Math.max(1, Math.round(img.naturalHeight * f / 2));
			const cx = c.getContext('2d');
			if (!cx) break;
			cx.imageSmoothingEnabled = true;
			cx.imageSmoothingQuality = 'high';
			cx.drawImage(prev, 0, 0, c.width, c.height);
			chain[level] = c;
		}
		src = chain[level];
		f /= 2;
		level++;
	}
	return { src, f: src === img ? 1 : (src as HTMLCanvasElement).width / img.naturalWidth };
}

// Device-pixel corners of the grid, the ring around it included (index (j + 1)·(n + 3) + i + 1 for i, j in −1…n+1).
let gx = new Float64Array(0), gy = new Float64Array(0);
// One row span per scanline, reused by every triangle.
let spanL = new Int32Array(0), spanR = new Int32Array(0);

function drawMesh(ctx: CanvasRenderingContext2D, img: HTMLImageElement, iw: number, ih: number, mesh: ImageMesh, ox: number, oy: number, n: number, scale: number, diag: number): void {
	const { src, f } = mipFor(img, scale);
	const w = src === img ? iw : (src as HTMLCanvasElement).width, h = src === img ? ih : (src as HTMLCanvasElement).height;
	// Source margin around each cell: enough pixels to cover a whole clipped pixel past the edge at this scale.
	const margin = Math.ceil(2 / Math.max(1e-3, scale / f)) + 1;
	const [tl, tr, , bl] = mesh.world;
	const ux = tr.x - tl.x, uy = tr.y - tl.y, vx = bl.x - tl.x, vy = bl.y - tl.y;
	const M = ctx.getTransform();
	const side = n + 3;
	if (gx.length < side * side) { gx = new Float64Array(side * side); gy = new Float64Array(side * side); }
	// The ring sits RING px outside the picture: there its border triangles paint the antialiased edge of the picture.
	const ring = Math.min(1, RING * n * Math.SQRT2 / Math.max(1, diag));
	for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) {
		const a = (i < 0 ? -ring : i > n ? n + ring : i) / n, b = (j < 0 ? -ring : j > n ? n + ring : j) / n;
		const p = mesh.project(tl.x + ux * a + vx * b, tl.y + uy * a + vy * b);
		const x = p.x + ox, y = p.y + oy, k = (j + 1) * side + i + 1;
		gx[k] = M.a * x + M.c * y + M.e; gy[k] = M.b * x + M.d * y + M.f;
	}
	const rows = ctx.canvas.height, cols = ctx.canvas.width, cw = w / n, ch = h / n;
	if (spanL.length < rows) { spanL = new Int32Array(rows); spanR = new Int32Array(rows); }
	const at = (i: number, j: number) => (j + 1) * side + i + 1;
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const k00 = at(i, j), k10 = k00 + 1, k01 = k00 + side, k11 = k01 + 1;
		const u0 = i * cw, v0 = j * ch;
		// Upper-left triangle: owns the ring outside the top and left edges (and the corners at their ends).
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.beginPath();
		let any = stairs(ctx, k00, k10, k01, rows, cols);
		if (j === 0) any = ringCell(ctx, at(i, -1), side, rows, cols) || any;
		if (i === 0) any = ringCell(ctx, at(-1, j), side, rows, cols) || any;
		if (i === 0 && j === 0) any = ringCell(ctx, at(-1, -1), side, rows, cols) || any;
		if (j === 0 && i === n - 1) any = ringCell(ctx, at(n, -1), side, rows, cols) || any;
		if (i === 0 && j === n - 1) any = ringCell(ctx, at(-1, n), side, rows, cols) || any;
		if (any) paint(ctx, src, w, h, margin, u0, v0, u0 + cw, v0, u0, v0 + ch, k00, k10, k01, u0, v0, cw, ch);
		ctx.restore();
		// Lower-right triangle: owns the ring outside the right and bottom edges.
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.beginPath();
		any = stairs(ctx, k11, k01, k10, rows, cols);
		if (i === n - 1) any = ringCell(ctx, at(n, j), side, rows, cols) || any;
		if (j === n - 1) any = ringCell(ctx, at(i, n), side, rows, cols) || any;
		if (i === n - 1 && j === n - 1) any = ringCell(ctx, at(n, n), side, rows, cols) || any;
		if (any) paint(ctx, src, w, h, margin, u0 + cw, v0 + ch, u0, v0 + ch, u0 + cw, v0, k11, k01, k10, u0, v0, cw, ch);
		ctx.restore();
	}
}

function ringCell(ctx: CanvasRenderingContext2D, k00: number, side: number, rows: number, cols: number): boolean {
	const k10 = k00 + 1, k01 = k00 + side, k11 = k01 + 1;
	const a = stairs(ctx, k00, k10, k01, rows, cols);
	return stairs(ctx, k11, k01, k10, rows, cols) || a;
}

// Where the edge p–q crosses the scanline centre yc. The endpoints go in a fixed order, so the two triangles that
// share an edge get the very same number and split the row at the same pixel.
function edgeX(p: number, q: number, yc: number): number {
	if (gy[p] > gy[q] || (gy[p] === gy[q] && gx[p] > gx[q])) { const t = p; p = q; q = t; }
	return gx[p] + (yc - gy[p]) * (gx[q] - gx[p]) / (gy[q] - gy[p]);
}

// Adds to the path the pixels whose centres fall in the triangle (device pixels, half-open on every side), as one
// outline along pixel edges. Neighbours tile the plane with no pixel shared and none missed, and an outline on pixel
// edges has no antialiasing: each pixel is painted once, at full coverage, by one triangle (v3.30.10).
function stairs(ctx: CanvasRenderingContext2D, a: number, b: number, c: number, rows: number, cols: number): boolean {
	if (Math.max(gx[a], gx[b], gx[c]) < 0 || Math.min(gx[a], gx[b], gx[c]) > cols) return false;
	// Sort by height: t on top, m in the middle, d at the bottom.
	let t = a, m = b, d = c, s: number;
	if (gy[m] < gy[t]) { s = t; t = m; m = s; }
	if (gy[d] < gy[m]) { s = m; m = d; d = s; }
	if (gy[m] < gy[t]) { s = t; t = m; m = s; }
	const y0 = Math.max(0, Math.ceil(gy[t] - 0.5)), y1 = Math.min(rows, Math.ceil(gy[d] - 0.5));
	if (!(y1 > y0)) return false;
	for (let y = y0; y < y1; y++) {
		const yc = y + 0.5;
		const xa = edgeX(t, d, yc), xb = yc < gy[m] ? edgeX(t, m, yc) : edgeX(m, d, yc);
		const l = Math.ceil(Math.min(xa, xb) - 0.5);
		spanL[y] = l;
		spanR[y] = Math.max(l, Math.ceil(Math.max(xa, xb) - 0.5));
	}
	// Down the left side, then up the right one; a vertex only where the span changes.
	let x = spanL[y0];
	ctx.moveTo(x, y0);
	for (let y = y0 + 1; y < y1; y++) if (spanL[y] !== x) { ctx.lineTo(x, y); x = spanL[y]; ctx.lineTo(x, y); }
	ctx.lineTo(x, y1);
	x = spanR[y1 - 1];
	ctx.lineTo(x, y1);
	for (let y = y1 - 1; y > y0; y--) if (spanR[y - 1] !== x) { ctx.lineTo(x, y); x = spanR[y - 1]; ctx.lineTo(x, y); }
	ctx.lineTo(x, y0);
	ctx.closePath();
	return true;
}

// One source triangle (image pixels) onto its screen triangle, clipped to the path just built: the affine that maps the
// three source points onto the three screen points, and only the cell's pixels (with a margin) drawn.
function paint(
	ctx: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, m: number,
	u0: number, v0: number, u1: number, v1: number, u2: number, v2: number,
	k0: number, k1: number, k2: number,
	cu: number, cv: number, cw: number, ch: number,
): void {
	ctx.clip();
	const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
	if (den === 0) return;
	const x0 = gx[k0], y0 = gy[k0], x1 = gx[k1], y1 = gy[k1], x2 = gx[k2], y2 = gy[k2];
	// Solve [a c e; b d f] · [u v 1]ᵀ = [x y]ᵀ for the three point pairs (device pixels: the clip's identity stays).
	const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
	const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
	const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
	const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
	ctx.transform(a, b, c, d, x0 - a * u0 - c * v0, y0 - b * u0 - d * v0);
	const l = Math.max(0, Math.floor(cu - m)), t = Math.max(0, Math.floor(cv - m));
	const r = Math.min(iw, Math.ceil(cu + cw + m)), btm = Math.min(ih, Math.ceil(cv + ch + m));
	ctx.drawImage(img, l, t, r - l, btm - t, l, t, r - l, btm - t);
}
