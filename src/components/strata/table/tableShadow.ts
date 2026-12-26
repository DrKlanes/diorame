// The drawing's shadow on the table: every layer's outline laid down backwards and to one side, as if the light came from the
// front and above. By the feet it is dark and sharp; the higher what casts it, the lighter and softer. All the layers melt
// into ONE stain (with one each, where they overlap it would look twice as dark). DARK: chosen by Moisés on his iPad, then 10 % darker.
import { drop, type TableScene } from './bakeTable';
import type { Layout } from './tableLayout';

/** Where the plane lies on the table, m: its near left corner is (x, z + d); `canvas` is black, only its opacity counts. */
export type Shadow = { canvas: HTMLCanvasElement; x: number; z: number; w: number; d: number };
/** Where the shadow of a point one metre up falls, m. */
export type Lean = { x: number; z: number };
const REACH = 0.45, DARK = 0.80;
/** `turn`: which way it falls, degrees clockwise seen from above; 0 is away from whoever looks. */
export const leanOf = (turn: number): Lean => ({ x: Math.sin(turn * Math.PI / 180) * REACH, z: -Math.cos(turn * Math.PI / 180) * REACH });
// Up to which height (share of the long side) each band goes, how blurred it is and how much it weighs.
const BANDS = [{ from: -1, full: 0, to: 0.07, blur: 0.011, weight: 1 }, { from: 0, full: 0.07, to: 0.4, blur: 0.03, weight: 0.72 }, { from: 0.07, full: 0.4, to: 1.5, blur: 0.065, weight: 0.5 }];

const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const shapes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function silhouette(src: HTMLCanvasElement): HTMLCanvasElement {
	let c = shapes.get(src);
	if (!c) {
		const k = Math.min(1, 384 / Math.max(src.width, src.height)); c = canvasOf(src.width * k, src.height * k);
		const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high';
		x.drawImage(src, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillRect(0, 0, c.width, c.height);
		shapes.set(src, c);
	}
	return c;
}

/** The scene with its layers' outlines instead of their pictures: all a shadow needs, and small enough to keep. */
export const outlinesOf = (s: TableScene): TableScene => ({ ...s, layers: s.layers.map(l => ({ ...l, canvas: silhouette(l.canvas) })) });

/** `px`: the picture's longest side. The layout says where each layer stands now. */
export function shadowOf(s: TableScene, l: Layout, px: number, lean: Lean): Shadow {
	const side = Math.max(l.width, l.height), pad = side * 0.2, zs = l.planes.map(p => p.z);
	const x = -l.width / 2 + Math.min(0, lean.x) * l.height - pad, w = l.width + Math.abs(lean.x) * l.height + pad * 2;
	const z = Math.min(...zs) + Math.min(0, lean.z) * l.height - pad, d = Math.max(...zs) + Math.max(0, lean.z) * l.height + pad - z;
	const q = px / Math.max(w, d), W = Math.round(w * q), H = Math.round(d * q), light = new Float32Array(W * H).fill(1);
	for (const b of BANDS) {
		const r = Math.max(1, Math.round(b.blur * side * q));
		const g = canvasOf(W, H).getContext('2d', { willReadFrequently: true })!;
		for (const p of l.planes) {
			const ink = silhouette(s.layers[p.layer].canvas), cut = canvasOf(ink.width, ink.height), c = cut.getContext('2d')!;
			const top = p.cy + p.h / 2, row = (y: number) => (top - y * side) / p.h * ink.height;
			if ((top - p.h) / side > b.to || top / side < b.from) { drop(cut); continue; }
			c.drawImage(ink, 0, 0); c.globalCompositeOperation = 'destination-in';
			const fade = c.createLinearGradient(0, row(b.to), 0, row(b.from)), at = (b.to - b.full) / (b.to - b.from);
			fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(at, '#000'); fade.addColorStop(1, b.from < 0 ? '#000' : 'rgba(0,0,0,0)');
			c.fillStyle = fade; c.fillRect(0, 0, cut.width, cut.height);
			const m = p.h / ink.height * q;
			g.setTransform(p.w / ink.width * q, 0, -lean.x * m, -lean.z * m, (p.cx - p.w / 2 + lean.x * top - x) * q, (p.z + lean.z * top - z) * q);
			g.drawImage(cut, 0, 0); drop(cut);
		}
		const raw = g.getImageData(0, 0, W, H).data; drop(g.canvas); let a = new Float32Array(W * H);
		for (let i = 0; i < a.length; i++) a[i] = raw[i * 4 + 3] / 255;
		for (let i = 0; i < 3; i++) a = blurRows(blurRows(a, W, H, r), H, W, r);
		for (let i = 0; i < a.length; i++) light[i] *= 1 - a[i] * b.weight * DARK;
	}
	const canvas = canvasOf(W, H), out = canvas.getContext('2d')!, img = out.createImageData(W, H);
	for (let i = 0; i < light.length; i++) img.data[i * 4 + 3] = (1 - light[i]) * 255;
	out.putImageData(img, 0, 0);
	return { canvas, x, z, w, d };
}

/** A box blur along the rows that also turns the picture on its side: twice, and it is back as it was. */
function blurRows(a: Float32Array, W: number, H: number, r: number): Float32Array<ArrayBuffer> {
	const out = new Float32Array(W * H), n = 2 * r + 1;
	for (let y = 0; y < H; y++) {
		let sum = 0; const o = y * W;
		for (let x = 0; x <= r && x < W; x++) sum += a[o + x];
		for (let x = 0; x < W; x++) {
			out[x * H + y] = sum / n;
			if (x + r + 1 < W) sum += a[o + x + r + 1];
			if (x - r >= 0) sum -= a[o + x - r];
		}
	}
	return out;
}
