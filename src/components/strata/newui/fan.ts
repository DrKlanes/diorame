// The shape of the corner palette: twenty-four dots in three rows of a quarter circle, their radius folded and open, and the
// core of the corner. Measured from the corner of a box of BOX px.
import { clamp, mix, spring, type Spring } from './springs';

export const BOX = 214;
/** Radius of the whole piece, folded and open. */
export const FOLDED = 138, OPEN = 203;
/** From the edges of the screen to the corner of the piece. */
export const EDGE = 10;

const ROWS = [7, 8, 9], AT_FOLDED = [77, 97.5, 121], AT_OPEN = [123.5, 151, 182];
/** Where each colour goes, as an index of the palette: in the fan the inks are ordered by hue, not as the palette lists them. */
export const PLACES: Record<'primary' | 'alternative', number[]> = {
	primary: [0, 4, 7, 9, 14, 16, 20, 1, 5, 8, 10, 15, 17, 18, 23, 2, 6, 13, 11, 12, 21, 22, 19, 3],
	alternative: [0, 4, 9, 10, 14, 16, 20, 1, 5, 12, 11, 15, 17, 21, 23, 2, 6, 7, 13, 19, 18, 22, 8, 3],
};

/** One dot. `open`: how far the fan is open here; `chosen` and `near`: how much it stands out. */
export type Dot = { place: number; row: number; open: Spring; chosen: Spring; near: Spring; x: number; y: number; r: number; half: number };

/** What the straight sides of the quarter take from each end of a row. */
const margin = (r: number) => Math.asin(9 / r);
const QUARTER = Math.PI / 2;

export function makeFan(paint: () => void) {
	const dots: Dot[] = ROWS.flatMap((n, row) => Array.from({ length: n }, () => row))
		.map((row, place) => ({ place, row, open: spring(0, 260, paint), chosen: spring(0, 320, paint), near: spring(0, 420, paint), x: 0, y: 0, r: 0, half: 0 }));
	const rows = ROWS.map((_, row) => dots.filter(d => d.row === row));
	/** With the fan open: the angle and the centre of each place. */
	const rest = rows.flatMap((row, j) => row.map((_, i) => {
		const r = AT_OPEN[j], e = margin(r), angle = e + (QUARTER - 2 * e) * (i + .5) / row.length;
		return { angle, x: BOX - Math.cos(angle) * r, y: BOX - Math.sin(angle) * r };
	}));

	/** The chosen dot asks for room and its neighbours give way. */
	function layOut() {
		rows.forEach((row, j) => {
			const widths = row.map(d => 1 + .36 * d.chosen.x), total = widths.reduce((a, b) => a + b);
			let before = 0;
			row.forEach((d, i) => {
				const r = mix(AT_FOLDED[j], AT_OPEN[j], d.open.x), e = margin(r), span = QUARTER - 2 * e;
				const half = span * r * widths[i] / total / 2, angle = e + span * (before + widths[i] / 2) / total;
				before += widths[i];
				d.half = half;
				d.r = Math.max(.1, (half - mix(1.1, 1.6, d.open.x)) * (1 - .24 * d.chosen.x) * (1 - .1 * d.near.x * (1 - d.chosen.x)));
				d.x = BOX - Math.cos(angle) * r;
				d.y = BOX - Math.sin(angle) * r;
			});
		});
	}

	/** The place under a point, given as its distance to the corner, with the fan open. Outside the rows: the nearest. */
	function placeAt(dx: number, dy: number): number {
		const r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
		const j = AT_OPEN.reduce((best, q, i) => (Math.abs(q - r) < Math.abs(AT_OPEN[best] - r) ? i : best), 0), e = margin(AT_OPEN[j]);
		const along = clamp((angle - e) / (QUARTER - 2 * e), 0, .9999);
		return ROWS.slice(0, j).reduce((a, b) => a + b, 0) + Math.floor(along * ROWS[j]);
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

/** The outline of the piece, with its three corners rounded. */
export function basePath(S: number): string {
	const r = 14, q = r / S, c = BOX;
	return `M${c} ${f(c - S + r)}Q${c} ${f(c - S)} ${f(c - Math.sin(q) * S)} ${f(c - Math.cos(q) * S)}`
		+ `A${f(S)} ${f(S)} 0 0 0 ${f(c - Math.cos(q) * S)} ${f(c - Math.sin(q) * S)}Q${f(c - S)} ${c} ${f(c - S + r)} ${c}`
		+ `L${c - 9} ${c}Q${c} ${c} ${c} ${c - 9}Z`;
}

/** The core, a quarter of a circle of the other ink. */
export function corePath(e: number): string {
	const C = mix(63, 107, e), g = BOX - 7, q = Math.sqrt(C * C - 49), a = BOX - q;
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
