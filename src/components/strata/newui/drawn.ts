// What the canvas draws over the picture, in ink and paper (canvas/drawnLook.ts): seen on any colour, because one of the two always
// is. One layer goes in a line; all of them, in dots. It runs at every frame of a drag: a path for each ink, and no filter.
import { isGalleryOpen } from '../../../hooks/useGalleryOpen';
import type { DrawnLook } from '../canvas/drawnLook';
import { clamp } from './springs';

type Ctx = CanvasRenderingContext2D;
type Spot = { x: number; y: number };

/** Of globals.css (--nu-ink, --nu-body), read by the theme that is on. `halo`: the paper under a line; `solid`: under the dots. */
const THEMES = {
	light: { ink: '#1b1b1a', paper: '#f7f5f0', halo: 'rgb(247 245 240 / .55)', solid: 'rgb(247 245 240 / .9)', veil: 'rgb(247 245 240 / .62)', wash: 'rgb(247 245 240 / .4)' },
	dark: { ink: '#f3f1ec', paper: '#1b1b1a', halo: 'rgb(27 27 26 / .55)', solid: 'rgb(27 27 26 / .9)', veil: 'rgb(27 27 26 / .62)', wash: 'rgb(27 27 26 / .4)' },
};
const theme = () => THEMES[document.documentElement.dataset.nu === 'dark' ? 'dark' : 'light'];

const LINE = 1.5, HALO = 3.6, DOT = 3.4, DOT_HALO = 6.4, EVERY = 11;
/** What is held: the ink of each kind, and the paper around it (px). */
const CORNER = 5.5, TURN = 5, SIDE = 3.5, STEP = 1.1, RIM = 2.2;
/** THE GUIDE, how much it is seen (0 to 1): the one number to change by eye. Its dots (px) are the same from near and from afar. */
const GUIDE_OPACITY = .25;
/** On light paper, the least light a dot is over dark ink: there the guide alone is nearly black on black. Lighter, more seen; and what is lighter than
 *  this under the dot, the empty paper to begin with, stays as it was. */
const GUIDE_OVER_DARK = '#737373';
const GUIDE_DOT = 1, GUIDE_CENTRE = { dot: 2, stronger: 1.8 };
let column: HTMLCanvasElement | null = null;
/** What the pieces take of the canvas: the top bar; the tools, with their options; the strip of layers; the column of the view. */
const TAKEN = { top: 60, bottom: 200, right: 146, left: 62 };
const KEYS = { w: 122, h: 40, gap: 16 };
const CAPSULE = { h: 27, pad: 12, from: 15 };

const between = (a: Spot, b: Spot, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const trace = (ctx: Ctx, points: Spot[]) => { points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); };
const plain = (ctx: Ctx) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; };

/** The same path in paper and then in ink. */
function inBoth(ctx: Ctx, path: () => void, paper = HALO, ink = LINE, under = theme().halo) {
	ctx.beginPath();
	path();
	ctx.lineWidth = paper;
	ctx.strokeStyle = under;
	ctx.stroke();
	ctx.lineWidth = ink;
	ctx.strokeStyle = theme().ink;
	ctx.stroke();
}

function knobs(ctx: Ctx, all: [at: Spot, r: number][], rim = RIM) {
	for (const [more, fill] of [[rim, theme().paper], [0, theme().ink]] as const) {
		ctx.beginPath();
		for (const [{ x, y }, r] of all) { ctx.moveTo(x + r + more, y); ctx.arc(x, y, r + more, 0, Math.PI * 2); }
		ctx.fillStyle = fill;
		ctx.fill();
	}
}

/** The part of a side that is seen, as how much of it: a box may be many times the screen, and what is out of it costs the same. */
function seen(a: Spot, b: Spot, w: number, h: number): [number, number] | null {
	let from = 0, to = 1;
	for (const [at, by, end] of [[a.x, b.x - a.x, w], [a.y, b.y - a.y, h]]) {
		if (Math.abs(by) < 1e-6) { if (at < -EVERY || at > end + EVERY) return null; continue; }
		const s = (-EVERY - at) / by, t = (end + EVERY - at) / by;
		from = Math.max(from, Math.min(s, t));
		to = Math.min(to, Math.max(s, t));
	}
	return from < to ? [from, to] : null;
}

/** A side in dots: the same number at any time that it is as long, one at each end. */
function dotted(ctx: Ctx, a: Spot, b: Spot, w: number, h: number) {
	const long = Math.hypot(b.x - a.x, b.y - a.y), part = seen(a, b, w, h);
	if (!part || long < 1) return;
	const n = Math.max(1, Math.round(long / EVERY));
	for (let i = Math.ceil(part[0] * n); i <= part[1] * n; i++) { const p = between(a, b, i / n); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y); }
}

function capsule(ctx: Ctx, text: string, x: number, y: number, w: number, h: number) {
	ctx.font = "600 12px 'Parkinsans Variable', sans-serif";
	const wide = ctx.measureText(text).width + 2 * CAPSULE.pad, { ink, paper } = theme();
	const left = clamp(x + CAPSULE.from, 10, Math.max(10, w - TAKEN.right - wide)), top = clamp(y - CAPSULE.h / 2, TAKEN.top, h - TAKEN.bottom - CAPSULE.h);
	for (const [more, fill] of [[1, paper], [0, ink]] as const) {
		ctx.beginPath();
		ctx.roundRect(left - more, top - more, wide + 2 * more, CAPSULE.h + 2 * more, CAPSULE.h / 2 + more);
		ctx.fillStyle = fill;
		ctx.fill();
	}
	ctx.fillStyle = paper;
	ctx.textBaseline = 'middle';
	ctx.fillText(text, left + CAPSULE.pad, top + CAPSULE.h / 2 + .5);
}

export const DRAWN: DrawnLook = {
	box(ctx, w, h, corners, sides, rotate, label) {
		ctx.save();
		plain(ctx);
		if (label) {
			ctx.lineCap = 'round';
			inBoth(ctx, () => corners.forEach((a, i) => dotted(ctx, a, corners[(i + 1) % 4], w, h)), DOT_HALO, DOT, theme().solid);
		} else inBoth(ctx, () => { trace(ctx, corners); ctx.closePath(); });
		const top = sides[0];
		knobs(ctx, [...[1 / 3, 2 / 3].map((t): [Spot, number] => [between(top, rotate, t), STEP]), ...sides.map((p): [Spot, number] => [p, SIDE]), ...corners.map((p): [Spot, number] => [p, CORNER]), [rotate, TURN]]);
		if (label) capsule(ctx, label, Math.min(...corners.map(p => p.x)), Math.min(...corners.map(p => p.y)), w, h);
		ctx.restore();
	},

	/** Under the box or, where the tools are, over its lower edge. Always where it can be pressed. */
	keysAt({ x, y }, w, h) {
		const last = h - TAKEN.bottom - KEYS.h, under = y + KEYS.gap;
		return { x: clamp(x, TAKEN.left + KEYS.w / 2, Math.max(w / 2, w - TAKEN.right - KEYS.w / 2)), y: clamp(under <= last ? under : y - KEYS.gap - KEYS.h, TAKEN.top, last) };
	},

	line(ctx, from, to, centre) {
		ctx.save();
		plain(ctx);
		inBoth(ctx, () => trace(ctx, [from, to]));
		knobs(ctx, [[centre, SIDE]]);
		ctx.restore();
	},

	guide: {
		apart: 40,
		draw(ctx, xs, ys, centre) {
			ctx.save();
			plain(ctx);
			// One column of dots, and that one again and again: a thousand circles cost more than the drawing under them.
			column ??= document.createElement('canvas');
			const strip = column, c = strip.getContext('2d'), wide = 2 * (GUIDE_DOT + 2), tall = ctx.canvas.height, isCentre = (at: number, of: number) => Math.abs(at - of) < .5;
			const all = (how: GlobalCompositeOperation, fill: string, ofCentre: string) => {
				ctx.globalCompositeOperation = how;
				if (strip.width !== wide || strip.height !== tall) { strip.width = wide; strip.height = tall; } else c?.clearRect(0, 0, wide, tall);
				if (c) {
					c.beginPath();
					for (const y of ys) { c.moveTo(wide / 2 + GUIDE_DOT, y); c.arc(wide / 2, y, GUIDE_DOT, 0, Math.PI * 2); }
					c.fillStyle = fill;
					c.fill();
				}
				for (const x of xs) if (!isCentre(x, centre.x)) ctx.drawImage(strip, x - wide / 2, 0);
				// The column of the centre, without the dot that is under it.
				const dot = (x: number, y: number, r: number) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); };
				ctx.fillStyle = fill;
				ctx.beginPath();
				for (const y of ys) if (!isCentre(y, centre.y)) dot(centre.x, y, GUIDE_DOT);
				ctx.fill();
				ctx.fillStyle = ofCentre;
				ctx.beginPath();
				dot(centre.x, centre.y, GUIDE_CENTRE.dot);
				ctx.fill();
			};
			// Of today's guide (canvas/drawCompositionGuide.ts), and fainter: on any colour it is that colour, a little lighter or a little darker.
			all('exclusion', `rgb(255 255 255 / ${GUIDE_OPACITY})`, `rgb(255 255 255 / ${GUIDE_OPACITY * GUIDE_CENTRE.stronger})`);
			if (theme() === THEMES.light) all('lighten', GUIDE_OVER_DARK, GUIDE_OVER_DARK);
			ctx.restore();
		},
	},

	frame(ctx, w, h, x, y, wide, tall) {
		// It would stick out from behind, above and below.
		if (isGalleryOpen()) return;
		ctx.save();
		plain(ctx);
		ctx.fillStyle = theme().veil;
		ctx.beginPath();
		ctx.rect(0, 0, w, h);
		ctx.rect(x, y, wide, tall);
		ctx.fill('evenodd');
		inBoth(ctx, () => ctx.rect(x, y, wide, tall));
		ctx.restore();
	},

	mark(ctx, ring, x, y) {
		for (const [wide, dot, color] of [[4.4, 4, theme().solid], [1.7, 2.2, theme().ink]] as const) {
			ctx.lineWidth = wide;
			ctx.strokeStyle = ctx.fillStyle = color;
			ctx.stroke(ring);
			ctx.beginPath();
			ctx.arc(x, y, dot, 0, Math.PI * 2);
			ctx.fill();
		}
	},

	light: () => ({ lines: [[3.5, theme().paper], [2, theme().ink]], veil: theme().wash }),
};
