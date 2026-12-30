// The shape of the corner palette: twenty-four dots in three rows of a quarter circle, their radius folded and open, and the
// core of the corner. Measured from the corner of a box of BOX px.
import { clamp, mix, spring, type Spring } from './springs';

export const BOX = 214;
/** Radius of the whole piece, folded and open. */
export const FOLDED = 138, OPEN = 203;
/** From the edges of the screen to the corner of the piece. */
export const EDGE = 10;
/** How far around the piece the pointer opens it, and how much wider it is once open. */
const NEAR = 6, WIDER = 12;
export const corner = () => ({ x: window.innerWidth - EDGE, y: window.innerHeight - EDGE });
/** Over the piece itself, folded or open. */
export const isOver = (x: number, y: number, isOpen: boolean) => Math.hypot(window.innerWidth - x, window.innerHeight - y) < EDGE + (isOpen ? OPEN + WIDER : FOLDED + NEAR);

/** All twenty-four measure the same and have the same gap along their row, in the three rows: no colour looks more important than
 *  another. What a longer row has over is more colours; and what is left goes to its two ends. The rows are in the middle of the band
 *  between the core (CORE) and the edge: the same air on both sides, folded and open, with room for the ring of the chosen one. */
const ROWS = [6, 8, 10], AT_FOLDED = [80, 100.5, 121], AT_OPEN = [126.5, 155, 183.5];
/** Radius of the core, folded and open. */
export const CORE = [63, 107];
/** Radius of a dot, from the centre of one to the next, and what its row opens on each side of the chosen one, for its ring. */
const DOT = [7.2, 11], APART = [17.8, 27], GIVE = [2, 3];
/** Where each colour goes, as an index of the palette: in the fan the inks are ordered by hue, not as the palette lists them. */
export const PLACES: Record<'primary' | 'alternative', number[]> = {
	primary: [0, 4, 9, 14, 16, 20, 1, 7, 5, 10, 15, 17, 18, 23, 2, 6, 8, 13, 11, 12, 21, 22, 19, 3],
	alternative: [0, 9, 10, 14, 16, 20, 1, 4, 12, 11, 15, 17, 21, 23, 2, 5, 6, 7, 13, 19, 18, 22, 8, 3],
};

/** One dot. `open`: how far the fan is open here; `chosen` and `near`: how much it stands out. */
export type Dot = { place: number; row: number; open: Spring; chosen: Spring; near: Spring; x: number; y: number; r: number; half: number };

const MIDDLE = Math.PI / 4;
/** The angle from one dot to the next, `apart` px away on a row of radius `r`. */
const turn = (apart: number, r: number) => 2 * Math.asin(apart / 2 / r);

export function makeFan(paint: () => void) {
	const dots: Dot[] = ROWS.flatMap((n, row) => Array.from({ length: n }, () => row))
		.map((row, place) => ({ place, row, open: spring(0, 260, paint), chosen: spring(0, 320, paint), near: spring(0, 420, paint), x: 0, y: 0, r: 0, half: 0 }));
	const rows = ROWS.map((_, row) => dots.filter(d => d.row === row));
	/** With the fan open: the angle and the centre of each place. */
	const rest = rows.flatMap((row, j) => row.map((_, i) => {
		const r = AT_OPEN[j], angle = MIDDLE + (i - (row.length - 1) / 2) * turn(APART[1], r);
		return { angle, x: BOX - Math.cos(angle) * r, y: BOX - Math.sin(angle) * r };
	}));

	/** The chosen dot asks for room for its ring and its row gives way on both sides. */
	function layOut() {
		rows.forEach((row, j) => row.forEach((d, i) => {
			const e = d.open.x, r = mix(AT_FOLDED[j], AT_OPEN[j], e), apart = mix(APART[0], APART[1], e);
			const given = row.reduce((sum, other, k) => sum + Math.sign(i - k) * other.chosen.x, 0) * mix(GIVE[0], GIVE[1], e);
			const angle = MIDDLE + (i - (row.length - 1) / 2) * turn(apart, r) + given / r;
			d.half = apart / 2;
			d.r = mix(DOT[0], DOT[1], e);
			d.x = BOX - Math.cos(angle) * r;
			d.y = BOX - Math.sin(angle) * r;
		}));
	}

	/** The place under a point, given as its distance to the corner, with the fan open. Outside the rows: the nearest. */
	function placeAt(dx: number, dy: number): number {
		const r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
		const j = AT_OPEN.reduce((best, q, i) => (Math.abs(q - r) < Math.abs(AT_OPEN[best] - r) ? i : best), 0), n = ROWS[j];
		const along = clamp(Math.round((angle - MIDDLE) / turn(APART[1], AT_OPEN[j]) + (n - 1) / 2), 0, n - 1);
		return ROWS.slice(0, j).reduce((a, b) => a + b, 0) + along;
	}

	/** The dot nearest to a point of the box as it is now, or -1. */
	function nearest(x: number, y: number, max = 24): number {
		let best = -1, d = max;
		for (const dot of dots) { const q = Math.hypot(dot.x - x, dot.y - y); if (q < d) { d = q; best = dot.place; } }
		return best;
	}

	return { dots, rest, layOut, placeAt, nearest };
}

const f = (n: number) => n.toFixed(2);

/** The outline of a swatch, cut by hand: hardly off a circle (3 %), another in each place and always the same there, all of them with the same
 *  area. `t`: the angle. `i`: its place plus one. As a share of its radius. */
export function wobble(t: number, i: number): number {
	const a = i * 2.39996, b = i * 1.7 + .6, m = .75 + .5 * ((i * 7) % 5) / 4, A = .03 * m, B = .0105;
	return (1 + A * Math.cos(2 * (t - a)) + B * Math.cos(3 * (t - b))) / Math.sqrt(1 + (A * A + B * B) / 2);
}
const TURNS = 24;
/** That outline as a closed curve (Catmull-Rom), its points in numbers around 0 with a radius of 1. Worked out once. */
const OUTLINES = Array.from({ length: 24 }, (_, place) => {
	const at = (k: number) => { const t = k / TURNS * 2 * Math.PI, r = wobble(t, place + 1); return [Math.cos(t) * r, Math.sin(t) * r]; };
	return Array.from({ length: TURNS }, (_, k) => {
		const [p, q, r, s] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
		return [q, [q[0] + (r[0] - p[0]) / 6, q[1] + (r[1] - p[1]) / 6], [r[0] - (s[0] - q[0]) / 6, r[1] - (s[1] - q[1]) / 6], r];
	});
});
/** The swatch of a place, `r` px of radius: the path is always the same one, and what changes is where it goes. */
export const swatchPath = (place: number): string =>
	OUTLINES[place].map(([q, c, d, r], k) => `${k ? '' : `M${q[0].toFixed(5)} ${q[1].toFixed(5)}`}C${[...c, ...d, ...r].map(n => n.toFixed(5)).join(' ')}`).join('') + 'Z';

/** The outline of the piece, with its three corners rounded. */
export function basePath(S: number): string {
	const r = 14, q = r / S, c = BOX;
	return `M${c} ${f(c - S + r)}Q${c} ${f(c - S)} ${f(c - Math.sin(q) * S)} ${f(c - Math.cos(q) * S)}`
		+ `A${f(S)} ${f(S)} 0 0 0 ${f(c - Math.cos(q) * S)} ${f(c - Math.sin(q) * S)}Q${f(c - S)} ${c} ${f(c - S + r)} ${c}`
		+ `L${c - 9} ${c}Q${c} ${c} ${c} ${c - 9}Z`;
}

/** The core, a quarter of a circle of the other ink. */
export function corePath(e: number): string {
	const C = mix(CORE[0], CORE[1], e), g = BOX - 7, q = Math.sqrt(C * C - 49), a = BOX - q;
	return `M${g} ${f(a + 3)}Q${g} ${f(a)} ${g - 3} ${f(a + .1)}A${f(C)} ${f(C)} 0 0 0 ${f(a + .1)} ${g - 3}Q${f(a)} ${g} ${f(a + 3)} ${g}H${g - 5}Q${g} ${g} ${g} ${g - 5}Z`;
}

/** Where each of the five buttons of the core goes. */
export function stationTransform(i: number, e: number): string {
	const a = (12.5 + 16.5 * i) * Math.PI / 180, r = mix(44, 90, e);
	return `translate(${f(BOX - Math.cos(a) * r)} ${f(BOX - Math.sin(a) * r)}) scale(${mix(.5, 1, e).toFixed(3)})`;
}
export const stationAngle = (i: number) => (12.5 + 16.5 * i) * Math.PI / 180;

export function loadedTransform(e: number): string {
	const l = mix(29, 36, e);
	return `translate(${f(BOX - l)} ${f(BOX - l)}) scale(${mix(.7, 1, e).toFixed(3)})`;
}
