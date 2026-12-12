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
/** Each triangle's clip grows by this much (px) so neighbours overlap and no hairline seam shows between them. */
const SEAM = 0.6;

/**
 * Paints an imported picture (v3.30.0) from its four projected corners (TL, TR, BR, BL). A layer's projection is affine
 * (scale, rotation, offset), so the picture is one drawImage under the matrix fitted to the corners: their mean edges,
 * exact for a parallelogram. When the projection bends (lens distortion in CINEMA and Plana: each point pushed by its
 * distance to the lens centre) and `mesh` is given, the picture is drawn as a grid of triangles (4–12 cells a side since v3.30.5, by its size on screen and how much it bends; v3.30.2: halved copies when it is drawn small) whose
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
		drawMesh(ctx, img, w, h, mesh, offsetX, offsetY, Math.min(MESH_MAX, Math.max(MESH_MIN, n)), diag / Math.hypot(w, h));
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

function drawMesh(ctx: CanvasRenderingContext2D, img: HTMLImageElement, iw: number, ih: number, mesh: ImageMesh, ox: number, oy: number, n: number, scale: number): void {
	const { src, f } = mipFor(img, scale);
	const w = src === img ? iw : (src as HTMLCanvasElement).width, h = src === img ? ih : (src as HTMLCanvasElement).height;
	// Source margin around each cell: enough pixels to cover the grown clip (2·SEAM on screen) at this scale.
	const margin = Math.ceil(2 * SEAM / Math.max(1e-3, scale / f)) + 1;
	const [tl, tr, , bl] = mesh.world;
	const ux = tr.x - tl.x, uy = tr.y - tl.y, vx = bl.x - tl.x, vy = bl.y - tl.y;
	const sx = new Float64Array((n + 1) * (n + 1)), sy = new Float64Array((n + 1) * (n + 1));
	for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
		const p = mesh.project(tl.x + ux * i / n + vx * j / n, tl.y + uy * i / n + vy * j / n);
		sx[j * (n + 1) + i] = p.x + ox; sy[j * (n + 1) + i] = p.y + oy;
	}
	const cw = w / n, ch = h / n;
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const k00 = j * (n + 1) + i, k10 = k00 + 1, k01 = k00 + n + 1, k11 = k01 + 1;
		const u0 = i * cw, v0 = j * ch;
		// Upper-left and lower-right triangles of the cell, in image pixels and on screen.
		tri(ctx, src, w, h, margin, u0, v0, u0 + cw, v0, u0, v0 + ch, sx[k00], sy[k00], sx[k10], sy[k10], sx[k01], sy[k01], u0, v0, cw, ch);
		tri(ctx, src, w, h, margin, u0 + cw, v0 + ch, u0, v0 + ch, u0 + cw, v0, sx[k11], sy[k11], sx[k01], sy[k01], sx[k10], sy[k10], u0, v0, cw, ch);
	}
}

// One source triangle (image pixels) onto one screen triangle: clip to the screen triangle (grown by SEAM), then the
// affine that maps the three source points onto the three screen points, and only the cell's pixels drawn.
function tri(
	ctx: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, m: number,
	u0: number, v0: number, u1: number, v1: number, u2: number, v2: number,
	x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
	cu: number, cv: number, cw: number, ch: number,
): void {
	const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
	if (den === 0) return;
	// Every edge pushed out by SEAM: the triangle scaled about its incentre by (r + SEAM) / r.
	const la = Math.hypot(x2 - x1, y2 - y1), lb = Math.hypot(x2 - x0, y2 - y0), lc = Math.hypot(x1 - x0, y1 - y0), per = la + lb + lc;
	const area2 = Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0));
	if (per === 0 || area2 === 0) return;
	const ix = (la * x0 + lb * x1 + lc * x2) / per, iy = (la * y0 + lb * y1 + lc * y2) / per;
	const k = 1 + SEAM / (area2 / per);
	ctx.save();
	ctx.beginPath();
	ctx.moveTo(ix + (x0 - ix) * k, iy + (y0 - iy) * k);
	ctx.lineTo(ix + (x1 - ix) * k, iy + (y1 - iy) * k);
	ctx.lineTo(ix + (x2 - ix) * k, iy + (y2 - iy) * k);
	ctx.closePath();
	ctx.clip();
	// Solve [a c e; b d f] · [u v 1]ᵀ = [x y]ᵀ for the three point pairs.
	const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
	const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
	const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
	const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
	ctx.transform(a, b, c, d, x0 - a * u0 - c * v0, y0 - b * u0 - d * v0);
	// `m` source pixels of margin around the cell, so the grown clip never shows an undrawn or faded edge.
	const l = Math.max(0, Math.floor(cu - m)), t = Math.max(0, Math.floor(cv - m));
	const r = Math.min(iw, Math.ceil(cu + cw + m)), btm = Math.min(ih, Math.ceil(cv + ch + m));
	ctx.drawImage(img, l, t, r - l, btm - t, l, t, r - l, btm - t);
	ctx.restore();
}
