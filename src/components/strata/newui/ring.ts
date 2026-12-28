// The options of a tool: loose round buttons around its head. Changing tool does not put them away: they travel to the next.
import { EDGE, FOLDED, OPEN } from './fan';
import { mix, place, pull, spring, clamp } from './springs';
import { RISE, SCALE, TOOLS, middle, toolX } from './toolbox';

/** Half of a button, and what it keeps clear of everything else. */
const BUTTON = 19, CLEAR = 27;
/** Half of what is seen of it, with its outline (.nu-body), and what there is always from one to the next: with any tool and any
 *  number of options, folded or open. */
const SEEN = 17.85, GAP = 6;
const SIZE = { open: BUTTON, folded: 16.5 };
/** From the centre of a button to the next one. */
export const pitch = (size: number) => 2 * SEEN * size / BUTTON + GAP;
/** The widest the arc gets, half of it: a little more than from side to side of the head. */
const WIDEST = 1.55;

/** Radius and half angle of the arc for `n` buttons. The gap gives the angle; when they do not fit from side to side, the arc grows. */
export function arc(n: number, open: boolean): { r: number; half: number } {
	const chord = pitch(open ? SIZE.open : SIZE.folded), least = open ? 70 : 58;
	if (n < 2) return { r: least, half: 0 };
	const r = Math.max(least, chord / 2 / Math.sin(WIDEST / (n - 1)));
	return { r, half: (n - 1) * Math.asin(chord / 2 / r) };
}

/** If the arc would step on the palette or leave the screen, it turns and rises just enough. */
function fit(X: number, Y: number, r: number, half: number, n: number, paletteOpen: boolean): { turn: number; up: number } {
	const W = window.innerWidth, H = window.innerHeight, keep = EDGE + (paletteOpen ? OPEN : FOLDED) + CLEAR, floor = H - 14 - 23;
	let best = Infinity, turn = 0, up = 0;
	for (let u = 0; u <= 56; u += 7) for (let g = -1.75; g <= .01; g += .07) {
		let over = 0;
		for (let i = 0; i < n; i++) {
			const a = -Math.PI / 2 + g + (n > 1 ? i / (n - 1) * 2 - 1 : 0) * half, x = X + Math.cos(a) * r, y = Y - u + Math.sin(a) * r;
			over += Math.max(0, keep - Math.hypot(W - x, H - y)) + Math.max(0, y - floor) + Math.max(0, CLEAR - x);
		}
		const cost = over * 60 + u * .6 - g * 10;
		if (cost < best) { best = cost; turn = Math.abs(g) < .02 ? 0 : g; up = u; }
	}
	return { turn, up };
}

export type Aim = { tool: number; count: number; open: boolean; paletteOpen: boolean; locked: boolean };

/** `buttons`: the ones on the arc, in order. `outer`: one more, outside the arc and beside the one it goes with. */
export function makeRing(buttons: () => { arc: HTMLElement[]; outer: { el: HTMLElement; beside: number } | null }) {
	const paint = () => {
		const { arc: els, outer } = buttons(), n = els.length, v = s.shown.x, r = s.r.x * mix(.7, 1, v), scale = (s.size.x / BUTTON * v).toFixed(3);
		const put = (el: HTMLElement, i: number, further: number) => {
			const a = -Math.PI / 2 + s.turn.x + (n > 1 ? (i / (n - 1) * 2 - 1) * s.half.x : 0) * v;
			el.style.transform = `translate(${(s.x.x + Math.cos(a) * (r + further)).toFixed(1)}px,${(s.y.x + Math.sin(a) * (r + further)).toFixed(1)}px) scale(${scale})`;
			el.style.opacity = clamp(v * 2 - 1, 0, 1).toFixed(3);
		};
		els.forEach((el, i) => put(el, i, 0));
		if (outer) put(outer.el, outer.beside, pitch(s.size.x));
	};
	const s = { x: spring(0, 300, paint), y: spring(0, 300, paint), r: spring(58, 300, paint), size: spring(SIZE.folded, 300, paint), half: spring(0, 300, paint), turn: spring(0, 300, paint), shown: spring(0, 300, paint) };

	/** Coordinates from the middle of the row, on the bottom edge of the screen. */
	const aim = ({ tool, count, open, paletteOpen, locked }: Aim) => {
		const n = locked ? 0 : count;
		if (n) {
			const { r, half } = arc(n, open), x = toolX(tool), y = -TOOLS[tool].head * SCALE - RISE + (open ? 28 : 36);
			const { turn, up } = fit(middle() + x, window.innerHeight + y, r, half, n, paletteOpen);
			const to = { x, y: y - up, r, half, turn, size: open ? SIZE.open : SIZE.folded };
			// Coming out of nowhere, they are born in their place.
			const fresh = s.shown.to === 0;
			for (const k of ['x', 'y', 'r', 'half', 'turn', 'size'] as const) if (fresh) place(s[k], to[k]); else pull(s[k], to[k]);
		}
		pull(s.shown, n ? 1 : 0);
		paint();
	};
	return { aim, top: () => s.y.x - s.r.x };
}
