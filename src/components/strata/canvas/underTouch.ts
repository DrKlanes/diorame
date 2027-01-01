// What the stroke of «Bajo la línea» touches, under the pen and when it is let go: the same answer for both, or it would jump. The fills
// of the layer are painted once on a small map, each in a colour of its own (as in elementsUnder.ts), and the stroke is laid over it.
import type { AppState, Point, Shape } from '../../../types/strataTypes';
import { pxPerWorldOf } from '../../../utils/strokeSmoothing';
import { mirrorOf } from '../../../utils/symmetryAxis';
import { FLAT, tinted, tintRead } from './elementsUnder';
import { paintLayerInk } from './layerInk';
import { linesOf, stackOf, type Touch } from './underOrder';

/** Pixels of the map, at most: with them, one of 4 px of the screen on a large monitor, and less on a tablet. */
const MOST = 400_000;
/** Less than this much of the stroke over a fill is going past it, not touching it. */
const GRAZE = .02;

type FillMap = {
	from: Shape[]; z: number; view: string;
	/** The corner of it, in units of the layer, and its px per unit. */
	x: number; y: number; k: number; w: number; h: number;
	/** At each px, which of the fills is seen, from 1. */
	who: Uint16Array;
	fills: Shape[];
	/** How high each one is. */
	height: number[];
};
let map: FillMap | null = null;
const canvases: (CanvasRenderingContext2D | null)[] = [null, null];
function canvas(i: number, w: number, h: number): CanvasRenderingContext2D {
	const g = canvases[i] ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	g.canvas.width = w; g.canvas.height = h;
	return g;
}

/** The painted ids of this visit: strokes of the Pincel that colour, which nothing in the drawing tells from a line of Dentro. */
export const colours = new Set<string>();

/** What can be seen of the layer, and with the symmetry, its other side. */
function mapOf(state: AppState, z: number): FillMap {
	const px = pxPerWorldOf(state, z), W = window.innerWidth, H = window.innerHeight, { x: panX, y: panY } = state.drawingPan, mirror = mirrorOf(state);
	const view = [px, W, H, panX, panY, mirror?.xx, mirror?.xy, mirror?.x0, mirror?.y0].join();
	if (map?.from === state.shapes && map.z === z && map.view === view) return map;
	const seen = [0, W].flatMap(x => [0, H].map(y => ({ x: (x - W / 2 - panX) / px, y: (y - H / 2 - panY) / px })));
	const all = mirror ? [...seen, ...seen.map(mirror.point)] : seen, xs = all.map(p => p.x), ys = all.map(p => p.y);
	const x = Math.min(...xs), y = Math.min(...ys), wide = Math.max(...xs) - x, high = Math.max(...ys) - y, k = Math.min(px, Math.sqrt(MOST / (wide * high)));
	const w = Math.ceil(wide * k), h = Math.ceil(high * k);
	const layer = state.shapes.filter(s => s.zIndex === z), lines = linesOf(layer, colours), fills = layer.filter(s => !lines.has(s));
	const who = new Uint16Array(w * h), order = new Map(stackOf(layer).map((s, i) => [s, i]));
	if (fills.some(s => !s.isEraser)) {
		const g = canvas(0, w, h);
		// A picture keeps its colours: what counts of it is its frame.
		paintLayerInk(g, fills.map((s, i) => ({ ...s, color: tinted(i), ...(s.type === 'image' && { type: undefined }) })), FLAT, x, y, k);
		const read = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), of = new Map(fills.map((_, i) => [tintRead(i), i + 1]));
		for (let i = 0, last = 0, it = 0; i < read.length; i++) {
			if (read[i] !== last) { last = read[i]; it = of.get(last) ?? 0; }
			who[i] = it;
		}
	}
	return map = { from: state.shapes, z, view, x, y, k, w, h, who, fills, height: fills.map(s => order.get(s)!) };
}

/** What a stroke touches: `points` are those of the hand, and `thickness`, that of the Pincel. Null if it would be seen on nothing. */
function touchOf({ x, y, k, w, h, who, fills, height }: FillMap, points: readonly Point[], thickness: number): Touch | null {
	const r = Math.max(thickness * k, 1.5) / 2 + 1, xs = points.map(p => (p.x - x) * k), ys = points.map(p => (p.y - y) * k);
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i]); y0 = Math.min(y0, ys[i]); x1 = Math.max(x1, xs[i]); y1 = Math.max(y1, ys[i]); }
	x0 = Math.max(0, Math.floor(x0 - r)); y0 = Math.max(0, Math.floor(y0 - r)); x1 = Math.min(w, Math.ceil(x1 + r)); y1 = Math.min(h, Math.ceil(y1 + r));
	if (!(x1 > x0 && y1 > y0)) return null;
	const wide = x1 - x0, high = y1 - y0, g = canvas(1, wide, high);
	g.beginPath();
	for (let i = 0; i < xs.length; i++) g.lineTo(xs[i] - x0, ys[i] - y0);
	if (xs.length === 1) g.lineTo(xs[0] - x0 + .1, ys[0] - y0);
	g.lineWidth = 2 * r - 2;
	g.lineCap = g.lineJoin = 'round';
	g.stroke();
	if (!thickness) g.fill();
	const { data } = g.getImageData(0, 0, wide, high), over = new Uint32Array(fills.length + 1);
	let all = 0;
	for (let j = 0, i = 3; j < high; j++) for (let n = (y0 + j) * w + x0, end = n + wide; n < end; n++, i += 4) if (data[i] > 127 && who[n]) { over[who[n]]++; all++; }
	let top = -1, behind = -1;
	for (let i = 0; i < fills.length; i++) {
		if (!over[i + 1] || over[i + 1] < all * GRAZE) continue;
		if (top < 0 || height[i] > height[top]) top = i;
		if (fills[i].isDrawBehind) behind = i;
	}
	return top < 0 ? null : { fill: fills[top].id, ...(behind >= 0 && { behind: fills[behind].id }) };
}

/** What each half of a stroke touches: the hand's, and with the symmetry, the other one. */
export function touchesOf(state: AppState, z: number, points: readonly Point[]): (Touch | null)[] {
	const on = mapOf(state, z), mirror = mirrorOf(state), thickness = state.tool === 'brush' ? state.currentBrushThickness : 0;
	return [points, ...(mirror ? [points.map(mirror.point)] : [])].map(p => touchOf(on, p, thickness));
}
