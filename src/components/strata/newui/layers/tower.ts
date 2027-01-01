// The larger view of the layers, painted: the sheets lying one over another, each one with its thread to the rail and from there to
// its eye. One canvas, painted only while something of it moves (Layers.tsx).
import { mix } from '../springs';
import { railY, sheetCorner, sheetMatrix, type Tower } from './geometry';

export type Sheet = {
	layer: number;
	position: number;
	picture: HTMLCanvasElement | null;
	chosen: boolean; hidden: boolean; pinned: boolean;
	/** Caught on another one, or another one on it. */
	caught: boolean;
	/** The height of its eye, where its thread ends. */
	eyeY: number;
	/** Chosen with others: how far from the rail the bracket that holds them is. */
	reach: number;
};
type Look = { dark: boolean; /** The view opening, 0 to 1. */ lifted: number };

const RADIUS = 13, TURN = Math.PI * 2;
/** The shadow of each picture, small: it falls blurred on the sheet below. */
const shadows = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function shadowOf(picture: HTMLCanvasElement): HTMLCanvasElement {
	const kept = shadows.get(picture);
	if (kept) return kept;
	const c = document.createElement('canvas');
	c.width = 160; c.height = Math.max(1, Math.round(160 * picture.height / picture.width));
	const g = c.getContext('2d')!;
	g.drawImage(picture, 0, 0, c.width, c.height);
	g.globalCompositeOperation = 'source-in';
	g.fillRect(0, 0, c.width, c.height);
	shadows.set(picture, c);
	return c;
}
const usable = (c: HTMLCanvasElement | null): c is HTMLCanvasElement => !!c && c.width > 0;

export function paintTower(canvas: HTMLCanvasElement, G: Tower, sheets: readonly Sheet[], { dark, lifted }: Look): void {
	const D = Math.min(2, window.devicePixelRatio || 1), W = Math.ceil(G.A), H = Math.ceil(G.Al), g = canvas.getContext('2d')!;
	if (canvas.width !== W * D || canvas.height !== H * D) { canvas.width = W * D; canvas.height = H * D; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; }
	const ink = dark ? '#f3f1ec' : '#1b1b1a', body = dark ? '#1b1b1a' : '#f7f5f0', paper = dark ? '#262624' : '#fdfcf9';
	const base = () => g.setTransform(D, 0, 0, D, 0, 0);
	base();
	g.clearRect(0, 0, W, H);
	g.lineJoin = 'round';
	g.imageSmoothingQuality = 'high';
	const outline = new Path2D();
	outline.roundRect(0, 0, G.w, G.h, RADIUS);
	let top: { path: Path2D; hidden: boolean } | null = null;
	sheets.forEach((s, i) => {
		const m = new DOMMatrix(sheetMatrix(G, s.position, lifted)), path = new Path2D();
		path.addPath(outline, m);
		g.save();
		g.clip(path);
		g.globalAlpha = s.chosen ? .8 : i ? s.reach ? .6 : .34 : 1;
		g.fillStyle = paper;
		g.fillRect(0, 0, W, H);
		g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
		g.globalAlpha = s.hidden ? .12 : 1;
		if (usable(s.picture)) g.drawImage(s.picture, 0, 0, G.w, G.h);
		const over = sheets.slice(i + 1).find(o => !o.hidden && usable(o.picture));
		if (over && !dark) {
			const far = (over.position - s.position) * lifted;
			g.globalAlpha = Math.min(.24, Math.max(.06, .26 - far * .05));
			g.drawImage(shadowOf(over.picture!), -far * 4, far * 6, G.w, G.h);
		}
		g.restore();
		g.strokeStyle = ink;
		g.globalAlpha = s.caught || s.reach ? 1 : dark ? .5 : .42;
		g.lineWidth = s.caught || s.reach ? 1.5 : .9;
		g.setLineDash(s.hidden ? [1.5, 4] : []);
		g.stroke(path);
		g.setLineDash([]);
		if (s.chosen) top = { path, hidden: s.hidden };
	});
	if (top) {
		const { path, hidden } = top as { path: Path2D; hidden: boolean };
		g.globalAlpha = 1;
		g.lineWidth = 2.2;
		g.lineCap = 'round';
		g.setLineDash(hidden ? [.1, 5] : []);
		g.stroke(path);
		g.setLineDash([]);
	}
	// The rail: ten marks that grow towards you, and on them the one of each layer.
	g.fillStyle = ink;
	g.globalAlpha = .5;
	for (let p = 0; p <= 9; p++) { g.beginPath(); g.arc(G.rail, railY(G, p, lifted), mix(.8, 2, p / 9), 0, TURN); g.fill(); }
	for (const s of sheets) {
		const [cx, cy] = sheetCorner(G, s.position, lifted), y = railY(G, s.position, lifted), r = mix(2.4, 4.8, s.position / 9), end = G.A - 2;
		g.strokeStyle = ink;
		g.globalAlpha = s.chosen ? 1 : .34;
		g.lineWidth = s.chosen ? 1.4 : .9;
		g.beginPath();
		g.moveTo(cx, cy);
		g.lineTo(G.rail - r - 2, y);
		g.moveTo(G.rail + r + 2, y);
		g.bezierCurveTo(mix(G.rail, end, .6), y, mix(G.rail, end, .5), s.eyeY, end, s.eyeY);
		g.stroke();
		g.globalAlpha = 1;
		if (s.reach) { g.lineWidth = 1.7; g.beginPath(); g.moveTo(G.rail + r, y); g.lineTo(G.rail + s.reach, y); g.stroke(); }
		g.fillStyle = body;
		g.beginPath(); g.arc(G.rail, y, r + 2, 0, TURN); g.fill();
		g.fillStyle = ink;
		g.lineWidth = 1.3;
		g.beginPath(); g.arc(G.rail, y, r, 0, TURN);
		if (s.chosen || s.reach) g.fill(); else g.stroke();
		if (s.pinned && !s.chosen) { g.beginPath(); g.arc(G.rail, y, r * .42, 0, TURN); g.fill(); }
	}
}

let probe: CanvasRenderingContext2D | null = null;
/** The layer under a point of the view: its mark on the rail; if not, the sheet nearest to you with something painted there; if
 *  there is nothing painted, the chosen one, or the nearest. */
export function layerAt(G: Tower, sheets: readonly Sheet[], x: number, y: number): number | null {
	if (Math.abs(x - G.rail) < 22) {
		const near = [...sheets].sort((a, b) => Math.abs(railY(G, a.position) - y) - Math.abs(railY(G, b.position) - y))[0];
		if (near && Math.abs(railY(G, near.position) - y) < 16) return near.layer;
	}
	probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
	let blank: Sheet | null = null;
	for (const s of [...sheets].reverse()) {
		const p = new DOMMatrix(sheetMatrix(G, s.position)).inverse().transformPoint({ x, y });
		if (p.x < 0 || p.y < 0 || p.x > G.w || p.y > G.h) continue;
		if (!blank || s.chosen) blank = s;
		if (s.hidden || !usable(s.picture)) continue;
		const k = s.picture.width / G.w;
		probe.clearRect(0, 0, 1, 1);
		probe.drawImage(s.picture, Math.min(s.picture.width - 1, p.x * k), Math.min(s.picture.height - 1, p.y * k), 1, 1, 0, 0, 1, 1);
		if (probe.getImageData(0, 0, 1, 1).data[3] > 40) return s.layer;
	}
	return blank?.layer ?? null;
}
