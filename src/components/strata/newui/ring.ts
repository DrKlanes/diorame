// The options of a tool: loose round buttons around its head. Changing tool does not put them away: they travel to the next.
// At rest only the ones that are on are left, each one shrunk to a dot over the head.
import { EDGE, FOLDED, OPEN } from './fan';
import { mix, place, pull, spring, clamp } from './springs';
import { outBy, RISE, SCALE, TOOLS, middle, toolX } from './toolbox';

/** What a button keeps clear of everything else, from its centre. */
const CLEAR = 27;
/** Half of what is seen of it, with its outline (.nu-body), and what there is always from one to the next: with any tool and any
 *  number of options. */
const SEEN = 17.85, GAP = 6;
/** And what there is besides between what can still be changed after drawing and what is decided when drawing. */
export const SPLIT = 11;
/** From the centre of a button to the next one. */
export const PITCH = 2 * SEEN + GAP;
/** The widest the arc gets, half of it: a little more than from side to side of the head. */
const WIDEST = 1.55;
/** The dots at rest: how large (of a button), the curve they lie on, from one to the next, and how far over the head. */
const DOT = { scale: .21, r: 40, apart: 10.5, over: 9 };

/**
 * Radius and half angle of the arc for `n` buttons, and the angle of each one from its middle. The gap gives the angle; when they do
 * not fit from side to side, the arc grows. `first`: how many go before the split (0: none).
 */
export function arc(n: number, first = 0): { r: number; half: number; at: number[] } {
	if (n < 2) return { r: 70, half: 0, at: [0] };
	const split = first > 0 && first < n ? SPLIT : 0, halfOf = (r: number) => (n - 1) * Math.asin(PITCH / 2 / r) + split / r / 2;
	let r = Math.max(70, PITCH / 2 / Math.sin(WIDEST / (n - 1)));
	while (split && halfOf(r) > WIDEST) r += .5;
	const half = halfOf(r), step = 2 * Math.asin(PITCH / 2 / r);
	return { r, half, at: Array.from({ length: n }, (_, i) => i * step - half + (i >= first ? split / r : 0)) };
}

/** If the arc would step on the palette or leave the screen, it turns and rises just enough. */
function fit(X: number, Y: number, r: number, at: number[], paletteOpen: boolean): { turn: number; up: number } {
	const W = window.innerWidth, H = window.innerHeight, keep = EDGE + (paletteOpen ? OPEN : FOLDED) + CLEAR, floor = H - 14 - 23;
	let best = Infinity, turn = 0, up = 0;
	for (let u = 0; u <= 56; u += 7) for (let g = -1.75; g <= .01; g += .07) {
		let over = 0;
		for (const spot of at) {
			const a = -Math.PI / 2 + g + spot, x = X + Math.cos(a) * r, y = Y - u + Math.sin(a) * r;
			over += Math.max(0, keep - Math.hypot(W - x, H - y)) + Math.max(0, y - floor) + Math.max(0, CLEAR - x);
		}
		const cost = over * 60 + u * .6 - g * 10;
		if (cost < best) { best = cost; turn = Math.abs(g) < .02 ? 0 : g; up = u; }
	}
	return { turn, up };
}

/** `first`: how many of the `count` go before the split. */
export type Aim = { tool: number; count: number; first: number; open: boolean; paletteOpen: boolean; locked: boolean };

/** `buttons`: the ones on the arc, in order. `outer`: one more, outside the arc and beside the one it goes with. `mark`: the line between the two groups. */
export function makeRing(buttons: () => { arc: HTMLElement[]; outer: { el: HTMLElement; beside: number } | null; mark: HTMLElement | null }) {
	/** Where each one goes, of half the arc; and the middle of the gap, when there is one. */
	let spots: number[] = [0], gap: number | null = null;
	const paint = () => {
		const { arc: els, outer, mark } = buttons(), v = s.shown.x, e = clamp(s.open.x, 0, 1) * v, r = s.r.x;
		const lit = [...els, ...(outer ? [outer.el] : [])].filter(el => el.getAttribute('aria-pressed') === 'true');
		const put = (el: HTMLElement, i: number, further: number) => {
			const a = -Math.PI / 2 + s.turn.x + (spots[i] ?? 0) * s.half.x;
			const k = lit.indexOf(el), b = k < 0 ? 0 : (k - (lit.length - 1) / 2) * DOT.apart / DOT.r;
			// On, it goes to its dot; off, it only draws back towards the head.
			const x0 = k < 0 ? Math.cos(a) * r * .72 : Math.sin(b) * DOT.r, y0 = k < 0 ? s.y.x + Math.sin(a) * r * .72 : s.top.x - DOT.over + DOT.r * (1 - Math.cos(b));
			const x = mix(x0, Math.cos(a) * (r + further), e), y = mix(y0, s.y.x + Math.sin(a) * (r + further), e);
			el.style.transform = `translate(${(s.x.x + x).toFixed(1)}px,${y.toFixed(1)}px) scale(${(mix(k < 0 ? .5 : DOT.scale, 1, e) * v).toFixed(3)})`;
			el.style.opacity = (k < 0 ? clamp(e * 2 - .6, 0, 1) : clamp(v * 2 - 1, 0, 1)).toFixed(3);
		};
		els.forEach((el, i) => put(el, i, 0));
		if (outer) put(outer.el, outer.beside, PITCH);
		if (mark) {
			const a = s.turn.x + (gap ?? 0) * s.half.x;
			mark.style.transform = `translate(${(s.x.x + Math.sin(a) * r).toFixed(1)}px,${(s.y.x - Math.cos(a) * r).toFixed(1)}px) rotate(${a.toFixed(3)}rad)`;
			mark.style.opacity = gap === null ? '0' : clamp(e * 2 - 1, 0, 1).toFixed(3);
		}
	};
	const s = { x: spring(0, 300, paint), y: spring(0, 300, paint), top: spring(0, 300, paint), r: spring(70, 300, paint), half: spring(0, 300, paint), turn: spring(0, 300, paint), open: spring(0, 300, paint), shown: spring(0, 300, paint) };

	/** Coordinates from the middle of the row, on the bottom edge of the screen. */
	const aim = ({ tool, count, first, open, paletteOpen, locked }: Aim) => {
		const n = locked ? 0 : count;
		if (n) {
			const { r, half, at } = arc(n, first), x = toolX(tool), y = -TOOLS[tool].head * SCALE - RISE + 28;
			spots = at.map(a => a / (half || 1));
			gap = first > 0 && first < n ? (spots[first - 1] + spots[first]) / 2 : null;
			const { turn, up } = fit(middle() + x, window.innerHeight + y, r, at, paletteOpen);
			const to = { x, y: y - up, top: -outBy(tool, true, { open: false, away: false, locked: false, pointed: -1 }), r, half, turn, open: open ? 1 : 0 };
			// Coming out of nowhere, they are born in their place.
			const fresh = s.shown.to === 0;
			for (const k of ['x', 'y', 'top', 'r', 'half', 'turn', 'open'] as const) if (fresh) place(s[k], to[k]); else pull(s[k], to[k], k === 'open' ? (open ? 330 : 230) : 300);
		}
		pull(s.shown, n ? 1 : 0);
		paint();
	};
	/** Where each one will be when the arc is open and still, on the screen: asked while it opens, they are not there yet. */
	const still = () => spots.map(spot => {
		const a = -Math.PI / 2 + s.turn.to + spot * s.half.to, x = middle() + s.x.to + Math.cos(a) * s.r.to, y = window.innerHeight + s.y.to + Math.sin(a) * s.r.to;
		return { left: x - SEEN, right: x + SEEN, top: y - SEEN, bottom: y + SEEN };
	});
	return { aim, still };
}
