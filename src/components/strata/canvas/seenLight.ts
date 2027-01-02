// The light of what is drawn with Dentro, in a gradient over each shape: measured on what is seen of it, and not on the whole shape, most
// of which may fall outside what there was. What is seen is a shape, and one light for all its pieces: its outline is worked out once
// and kept while neither it nor what was there before it changes. Painting only takes that outline to the screen.
//
// What there was is read from a small map of the layer, painted by its own painters: erased, a picture's see-through part and the letters
// of a text are as on the drawing. The shape is laid over it by its numbers, for the stroke under the pen to cost next to nothing and to
// give the same answer as once it is let go.
import { fluidDot } from '../../../utils/brushTap';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import type { Point, Shape } from '../../../types/strataTypes';
import { FLAT } from './elementsUnder';
import { paintLayerInk } from './layerInk';
import { seenLight, type SeenLight } from './light';
import { outlineOf } from './outline';
import { ScreenRun } from './screenRun';
import { PEN } from './underLine';

/** The longest side of the map, in px. */
const SIDE = 1024;
/** Alpha (of 255) from which there is something: a line finer than a px of the map still is. */
const INKED = 48;
/** Maps kept at once, and ms unused after which their canvases are given back. */
const MAPS = 3, IDLE = 4000;
/** A gesture that changes the layer on every frame (its thickness, the Eraser by elements) leaves no time to measure it all again on each one.
 *  Where that takes longer than the first of these (ms), each shape keeps the light it had until the hand lifts, or is still for the second. */
const SPARE = 8, STILL = 200;
/** Parts of the size of what is seen in which a long straight side goes, for a lens to bend it. */
const PARTS = 8;

/** What is seen of a shape, by its outermost points (x, y, x, y…) in the plane of the layer. Null: nothing. */
type Seen = Float64Array | null;
type Box = { x0: number; y0: number; x1: number; y1: number };

/** What there was, in px of `k` per unit from (x, y). */
type Ground = {
	ctx: CanvasRenderingContext2D;
	under: readonly Shape[];
	x: number; y: number; k: number; w: number; h: number;
	ink: Uint8Array;
	/** The first and the last px with ink of each row. */
	from: Int32Array; to: Int32Array;
	used: number;
};

const sameShape = (a: Shape, b: Shape): boolean => a === b || (a.points === b.points && a.originalPoints === b.originalPoints && a.brushThickness === b.brushThickness
	&& a.brushMode === b.brushMode && a.isEraser === b.isEraser && a.isDrawBehind === b.isDrawBehind && a.type === b.type && a.text === b.text && a.font === b.font && a.fontSize === b.fontSize
	&& a.align === b.align && a.rotation === b.rotation && a.textMatrix === b.textMatrix && a.image?.id === b.image?.id && (a.group?.join() === b.group?.join()));
const begins = (all: readonly Shape[], first: readonly Shape[]): boolean => first === all || (first.length <= all.length && first.every((s, i) => sameShape(s, all[i])));
const isSameList = (a: readonly Shape[], b: readonly Shape[]): boolean => a === b || (a.length === b.length && begins(a, b));

/** Where a shape has ink, or takes it: null when its points do not say. */
function boxOf(s: Shape): Box | null {
	if (s.type === 'text') return null;
	const o = outlineOf(s.points), pad = (s.brushMode === 'uniform' ? s.brushThickness ?? 20 : 0) / 2;
	return { x0: o.minX - pad, y0: o.minY - pad, x1: o.maxX + pad, y1: o.maxY + pad };
}
const inkBox = (s: Shape): Box => {
	const box = boxOf(s);
	if (box) return box;
	const [a] = s.points, reach = (s.fontSize || 40) * Math.max(2, ...(s.text ?? '').split('\n').map(l => l.length)) * Math.max(1, ...(s.textMatrix ?? [1]).map(Math.abs)) * 1.2;
	return { x0: a.x - reach, y0: a.y - reach, x1: a.x + reach, y1: a.y + reach };
};

let grounds: Ground[] = [], clock = 0, idle: ReturnType<typeof setTimeout> | undefined;
let measured = new WeakMap<readonly Point[], { shape: Shape; under: readonly Shape[]; seen: Seen }>();
let layers = new WeakMap<readonly Shape[], Layer>();

/** What was read stays, for the next stroke to begin at once; the canvas goes. */
function giveBack(): void {
	for (const g of grounds) g.ctx.canvas.width = g.ctx.canvas.height = 0;
}
let isListening = false;
/** Letters whose font arrives, and pictures that finish decoding, change what there is. */
function listen(): void {
	if (isListening) return;
	isListening = true;
	const forget = () => { if (isSettling) return; grounds = []; measured = new WeakMap(); layers = new WeakMap(); };
	document.fonts?.addEventListener?.('loadingdone', forget);
	window.addEventListener(IMAGE_DECODED_EVENT, forget);
	const lift = ({ pointerId }: PointerEvent) => { hands.delete(pointerId); if (!hands.size) settle(); };
	window.addEventListener('pointerdown', e => { hands.add(e.pointerId); }, true);
	window.addEventListener('pointerup', lift, true);
	window.addEventListener('pointercancel', lift, true);
}

/** The piece of the plane that holds them all, in steps: one more shape rarely asks for another map. */
function placeOf(under: readonly Shape[]): Pick<Ground, 'x' | 'y' | 'k' | 'w' | 'h'> | null {
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const s of under) if (!s.isEraser) {
		const b = inkBox(s);
		x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1);
	}
	const size = Math.max(x1 - x0, y1 - y0, 1);
	if (!Number.isFinite(size)) return null;
	const px = 2 ** Math.ceil(Math.log2(size / (SIDE - 66))), step = 32 * px, x = Math.floor(x0 / step) * step, y = Math.floor(y0 / step) * step;
	return { x, y, k: 1 / px, w: Math.ceil((x1 - x) / step) * 32 + 2, h: Math.ceil((y1 - y) / step) * 32 + 2 };
}

function read(g: Ground, box: Box | null): void {
	const { w, h, k, ink, from, to } = g, at = (v: number, o: number, most: number) => Math.min(most, Math.max(0, Math.round((v - o) * k)));
	const x0 = box ? at(box.x0 - 2 / k, g.x, w) : 0, y0 = box ? at(box.y0 - 2 / k, g.y, h) : 0, x1 = box ? at(box.x1 + 2 / k, g.x, w) : w, y1 = box ? at(box.y1 + 2 / k, g.y, h) : h;
	if (x1 <= x0 || y1 <= y0) return;
	const { data } = g.ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
	for (let y = y0, i = 3; y < y1; y++) {
		for (let n = y * w + x0, end = y * w + x1; n < end; n++, i += 4) ink[n] = data[i] >= INKED ? 1 : 0;
		const row = ink.subarray(y * w, (y + 1) * w);
		from[y] = row.indexOf(1);
		to[y] = row.lastIndexOf(1);
	}
}

/** The map of what there was before a shape: one that is here, one with the first of it and the rest painted over, or a new one. */
function groundOf(under: readonly Shape[], depth: number): Ground | null {
	let g = grounds.find(g => isSameList(g.under, under));
	if (!g) {
		const place = placeOf(under);
		if (!place) return null;
		const isPlace = (g: Ground) => g.x === place.x && g.y === place.y && g.k === place.k && g.w === place.w && g.h === place.h;
		g = grounds.find(g => g.ctx.canvas.width > 0 && isPlace(g) && begins(under, g.under));
		const first = g ? g.under.length : 0;
		if (!g) {
			const old = grounds.length < MAPS ? null : grounds.reduce((a, b) => (b.used < a.used ? b : a)), ctx = old?.ctx ?? document.createElement('canvas').getContext('2d', { willReadFrequently: true });
			if (!ctx) return null;
			ctx.canvas.width = place.w;
			ctx.canvas.height = place.h;
			if (old) grounds.splice(grounds.indexOf(old), 1);
			grounds.push(g = { ctx, under, ...place, ink: new Uint8Array(place.w * place.h), from: new Int32Array(place.h).fill(-1), to: new Int32Array(place.h).fill(-1), used: 0 });
		}
		const more = under.slice(first), boxes = first ? more.map(boxOf) : [null];
		paintLayerInk(g.ctx, depth ? more.map(s => ({ ...s, group: s.group?.slice(depth) })) : more, FLAT, g.x, g.y, g.k);
		read(g, boxes.reduce((a, b) => a && b && { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
		g.under = under;
	}
	g.used = ++clock;
	clearTimeout(idle);
	idle = setTimeout(giveBack, IDLE);
	return g;
}

/** The outermost points of each row of the map, as they are found. */
class Edges {
	left = new Float64Array(0); leftY = new Float64Array(0); right = this.left; rightY = this.leftY;
	n = 0; top = Infinity; topX = 0; bottom = -Infinity; bottomX = 0;
	/** The same by bands of eight rows, to know soon what is inside. */
	least = new Float64Array(0); most = this.least;
	clear(n: number): void {
		const bands = (n >> 3) + 1;
		if (this.least.length < bands) [this.least, this.most] = [new Float64Array(bands), new Float64Array(bands)];
		this.least.fill(Infinity, 0, bands);
		this.most.fill(-Infinity, 0, bands);
		if (this.left.length < n) [this.left, this.leftY, this.right, this.rightY] = [0, 0, 0, 0].map(() => new Float64Array(n));
		this.left.fill(Infinity, 0, n);
		this.right.fill(-Infinity, 0, n);
		this.n = n; this.top = Infinity; this.bottom = -Infinity;
	}
	add(x: number, y: number): void {
		const row = Math.min(this.n - 1, Math.max(0, Math.floor(y))), band = row >> 3;
		if (x < this.least[band]) this.least[band] = x;
		if (x > this.most[band]) this.most[band] = x;
		if (x < this.left[row]) { this.left[row] = x; this.leftY[row] = y; }
		if (x > this.right[row]) { this.right[row] = x; this.rightY[row] = y; }
		if (y < this.top) { this.top = y; this.topX = x; }
		if (y > this.bottom) { this.bottom = y; this.bottomX = x; }
	}
	/** Whether the square of this half side is between points found already: nothing in it is outermost. */
	holds(x: number, y: number, r: number): boolean {
		const up = (Math.floor(y - r) >> 3) - 1, down = (Math.ceil(y + r) >> 3) + 1;
		return up >= 0 && down <= this.n >> 3 && this.least[up] <= x - r && this.most[up] >= x + r && this.least[down] <= x - r && this.most[down] >= x + r;
	}
}
const edges = new Edges();

const has = ({ ink, w, h }: Ground, x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && ink[Math.floor(y) * w + Math.floor(x)] === 1;
/** What there is between two points of a row. An end with ink under it is where the shape says; any other, where the ink is. */
function span({ ink, w, from, to }: Ground, row: number, a: number, b: number): void {
	const first = from[row], last = to[row];
	if (first < 0 || a >= last + 1 || b < first) return;
	const y = row + .5, at = row * w;
	let l = Math.max(0, Math.floor(a)), r = Math.min(w - 1, Math.floor(b));
	if (a < 0 || !ink[at + l]) {
		l = ink.indexOf(1, at + l) - at;
		if (l > r) return;
		a = l;
	}
	if (b >= w || !ink[at + r]) b = ink.lastIndexOf(1, at + r) - at + 1;
	edges.add(a, y);
	edges.add(Math.max(a, b), y);
}

/** Half a turn of a sine, for the width of Fluido. */
const SWELL = Float64Array.from({ length: 1025 }, (_, i) => Math.sin(i / 1024 * Math.PI));
const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
/** A stroke, as wide as it is at each of its points: the line the pen leaves, which is the same under it and once it is let go. */
function coverLine(g: Ground, line: readonly Point[], { brushMode, brushThickness }: Shape): void {
	const { k, h } = g, last = line.length - 1, most = (brushThickness || 20) * k / 2;
	const wide = (i: number) => (brushMode === 'tapered' ? most * SWELL[Math.round(i / (last || 1) * 1024)] : most);
	const dab = (x: number, y: number, r: number) => {
		// All of it on ink, which is most of them: its outline says it, with no need to go row by row.
		let on = has(g, x, y);
		if (r < 1) {
			if (on) edges.add(x, y);
			return;
		}
		for (let i = 0; on && i < 8; i++) on = has(g, x + r * AROUND[i][0], y + r * AROUND[i][1]);
		if (on) {
			for (let i = 0; i < 8; i++) edges.add(x + r * AROUND[i][0], y + r * AROUND[i][1]);
			return;
		}
		const step = Math.max(1, Math.floor(r / 4));
		for (let row = Math.max(0, Math.ceil((y - r - .5) / step) * step), end = Math.min(h - 1, y + r - .5); row <= end; row += step) {
			const half = Math.sqrt(Math.max(0, r * r - (row + .5 - y) ** 2));
			span(g, row, x - half, x + half);
		}
	};
	let x = 0, y = 0, wait = 0;
	for (let i = 0; i <= last; i++) {
		const ax = x, ay = y;
		x = (line[i].x - g.x) * k;
		y = (line[i].y - g.y) * k;
		if (!edges.holds(x, y, most)) for (let j = 0, r = wide(i); j < 5; j++) {
			const px = x + (j === 1 ? -r : j === 2 ? r : 0), py = y + (j === 3 ? -r : j === 4 ? r : 0);
			if (has(g, px, py)) edges.add(px, py);
		}
		if (!i) continue;
		// A dab every third of its radius, from where the last one was.
		const d = Math.hypot(x - ax, y - ay);
		for (; wait <= d; ) {
			const t = d ? wait / d : 0, now = wide(i - 1 + t), cx = ax + (x - ax) * t, cy = ay + (y - ay) * t;
			if (!edges.holds(cx, cy, now)) dab(cx, cy, now);
			wait += Math.max(1, now / 3);
		}
		wait -= d;
	}
	dab(x, y, wide(last));
}

/** Where the outline crosses each row: a list per row, in arrays that are reused. */
let head = new Int32Array(0), next = new Int32Array(4096), across = new Float64Array(4096), turn = new Int8Array(4096);
/** An outline, filled as the canvas does. */
function coverFill(g: Ground, { xy, n }: { xy: Float64Array; n: number }): void {
	const { k, h } = g;
	if (head.length < h) head = new Int32Array(h);
	head.fill(-1, 0, h);
	let count = 0;
	for (let i = 0; i < n; i++) {
		const j = i + 1 < n ? i + 1 : 0, x = (xy[2 * i] - g.x) * k, y = (xy[2 * i + 1] - g.y) * k, x2 = (xy[2 * j] - g.x) * k, y2 = (xy[2 * j + 1] - g.y) * k;
		if (has(g, x, y)) edges.add(x, y);
		const end = Math.min(h, Math.ceil(Math.max(y, y2) - .5));
		for (let row = Math.max(0, Math.ceil(Math.min(y, y2) - .5)); row < end; row++) {
			if (count === next.length) {
				const grow = <T extends Int32Array | Float64Array | Int8Array>(a: T, b: T): T => { b.set(a); return b; };
				next = grow(next, new Int32Array(2 * count)); across = grow(across, new Float64Array(2 * count)); turn = grow(turn, new Int8Array(2 * count));
			}
			const at = x + (row + .5 - y) * (x2 - x) / (y2 - y);
			// In order from the left.
			let before = -1, after = head[row];
			while (after >= 0 && across[after] < at) { before = after; after = next[after]; }
			across[count] = at; turn[count] = y2 > y ? 1 : -1; next[count] = after;
			if (before < 0) head[row] = count; else next[before] = count;
			count++;
		}
	}
	for (let row = 0; row < h; row++) for (let i = head[row], around = 0, start = 0; i >= 0; i = next[i]) {
		if (!around) start = across[i];
		around += turn[i];
		if (!around) span(g, row, start, across[i]);
	}
}

/** The outermost of the points found, in the plane of the layer, with the long sides in parts. */
function hull({ x, y, k }: Ground): Seen {
	if (edges.top > edges.bottom) return null;
	const chain = (xs: Float64Array, ys: Float64Array, side: number): number[] => {
		const out: number[] = [];
		const add = (px: number, py: number) => {
			for (let n = out.length; n >= 4 && side * ((out[n - 2] - out[n - 4]) * (py - out[n - 3]) - (out[n - 1] - out[n - 3]) * (px - out[n - 4])) <= 0; n = out.length) out.length = n - 2;
			out.push(px, py);
		};
		add(edges.topX, edges.top);
		for (let row = 0; row < edges.n; row++) if (Number.isFinite(xs[row])) add(xs[row], ys[row]);
		add(edges.bottomX, edges.bottom);
		return out;
	};
	const left = chain(edges.left, edges.leftY, -1), right = chain(edges.right, edges.rightY, 1), round = [...right];
	for (let i = left.length - 4; i >= 2; i -= 2) round.push(left[i], left[i + 1]);
	const out: number[] = [], n = round.length, long = Math.max(edges.bottom - edges.top, 1) / PARTS;
	for (let i = 0; i < n; i += 2) {
		const ax = round[i], ay = round[i + 1], bx = round[(i + 2) % n], by = round[(i + 3) % n], parts = Math.min(PARTS, Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / long)));
		for (let j = 0; j < parts; j++) out.push(x + (ax + (bx - ax) * j / parts) / k, y + (ay + (by - ay) * j / parts) / k);
	}
	return Float64Array.from(out);
}

function seenOf(shape: Shape, under: readonly Shape[], depth: number): Seen {
	const g = under.length ? groundOf(under, depth) : null;
	if (!g) return null;
	edges.clear(g.h);
	if (shape.originalPoints?.length) coverLine(g, shape.originalPoints, shape);
	else coverFill(g, outlineOf(shape.points));
	return hull(g);
}

/** What is known of a layer: what is seen of each of its shapes that ask, and what there is under each half of the stroke under the pen.
 *  `waits`: the turn in which some of them kept what was seen before; once it is over, they are measured. */
type Layer = { seen: Map<string, Seen>; pens: Map<string, { under: readonly Shape[]; depth: number }>; all: readonly Shape[]; waits: number };

/** Pointers that are down. */
const hands = new Set<number>();
/** How each plane was the last time its drawing changed: its shapes, how many, and what measuring them took. `isDue`: this time, they are measured. */
const lasts = new Map<number, { layer: Layer; count: number; took: number; isDue: boolean }>();
let turnNow = 1, isWaiting = false, isSettling = false, still: ReturnType<typeof setTimeout> | undefined;
/** What waits is measured, and what was painted meanwhile is painted again. */
function settle(): void {
	clearTimeout(still);
	if (!isWaiting) return;
	isWaiting = false;
	turnNow++;
	for (const last of lasts.values()) last.isDue = last.layer.waits > 0;
	isSettling = true;
	window.dispatchEvent(new Event(IMAGE_DECODED_EVENT));
	isSettling = false;
}

function layerOf(shapes: readonly Shape[]): Layer {
	const known = layers.get(shapes), isLate = !!known?.waits && known.waits !== turnNow;
	if (known && !isLate) return known;
	listen();
	// Such a gesture adds no shapes.
	const plane = shapes[0]?.zIndex ?? 0, last = lasts.get(plane), began = performance.now();
	const isHeld = !!last && !last.isDue && !isLate && hands.size > 0 && last.took > SPARE && shapes.length <= last.count;
	let hasMeasured = false;
	const layer: Layer = { seen: new Map(), pens: new Map(), all: [], waits: 0 }, { seen, pens } = layer;
	/** One level: a group knows nothing of what is outside it. What is drawn inside adds no ink. */
	const walk = (from: number, to: number, depth: number): readonly Shape[] => {
		const before: Shape[] = [];
		let under: readonly Shape[] = [], compared: readonly Shape[] | null = null, isSame = false;
		const now = () => (under.length === before.length ? under : under = before.slice());
		for (let i = from; i < to;) {
			const s = shapes[i], id = s.group?.[depth];
			let end = i + 1;
			if (id !== undefined) {
				while (end < to && shapes[end].group?.[depth] === id) end++;
				walk(i, end, depth + 1);
				for (let j = i; j < end; j++) before.push(shapes[j]);
			} else if (s.id.startsWith(PEN)) pens.set(s.id, { under: now(), depth });
			else if (!s.isDrawInside || s.isDrawBehind || s.isEraser) before.push(s);
			else if (s.seenLight) {
				const kept = measured.get(s.points), list = now();
				if (kept && compared !== kept.under) { compared = kept.under; isSame = isSameList(kept.under, list); }
				// The list it was measured with may be an older one, of other objects: this one is for the next time.
				if (kept && isSame && sameShape(kept.shape, s)) seen.set(s.id, kept.seen);
				else if (isHeld && last.layer.seen.has(s.id)) {
					seen.set(s.id, last.layer.seen.get(s.id)!);
					layer.waits = turnNow;
				} else {
					hasMeasured = true;
					const own = seenOf(s, list, depth);
					measured.set(s.points, { shape: s, under: list, seen: own });
					seen.set(s.id, own);
				}
			}
			i = end;
		}
		return now();
	};
	layer.all = walk(0, shapes.length, 0);
	layers.set(shapes, layer);
	lasts.set(plane, { layer, count: shapes.length, took: hasMeasured && !layer.waits ? performance.now() - began : last?.took ?? 0, isDue: false });
	if (layer.waits) {
		isWaiting = true;
		clearTimeout(still);
		still = setTimeout(settle, STILL);
	}
	return layer;
}

const run = new ScreenRun();

export const SEEN_LIGHT: SeenLight = (shapes, shape, grad, project, dx, dy, moved) => {
	// A dot is of one colour.
	if (fluidDot(shape)) return null;
	const layer = layerOf(shapes);
	let seen = layer.seen.get(shape.id) ?? null;
	if (shape.id.startsWith(PEN)) {
		const { under, depth } = layer.pens.get(shape.id) ?? { under: layer.all, depth: 0 };
		seen = seenOf(shape, under, depth);
	}
	if (!seen) return null;
	if (moved) {
		const points = Array.from({ length: seen.length / 2 }, (_, i) => ({ x: seen![2 * i], y: seen![2 * i + 1] }));
		seen = Float64Array.from(moved({ id: '', color: '', zIndex: shape.zIndex, points }).points.flatMap(p => [p.x, p.y]));
	}
	project.run(seen, seen.length / 2, dx, dy, run.resize(seen.length / 2));
	return run.light(grad);
};

/** From here on those shapes are lit so; what is painted already is painted again. */
export function bringSeenLight(): void {
	if (seenLight.of) return;
	seenLight.of = SEEN_LIGHT;
	window.dispatchEvent(new Event(IMAGE_DECODED_EVENT));
}
