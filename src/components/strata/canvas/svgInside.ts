// What is drawn inside something that fades fades with it: on the canvas it only takes the place of the ink that is there. In an SVG
// with no masks it lies on top, and can only add: as plain ink, what is under it would show through. So its gradient gets the colours
// that give, over that ink and on white paper, what the canvas shows.
import type { Stop } from './light';

/** Steps of that gradient, and points it is measured with by side of its box. */
const STEPS = 8, SIDE = 24, PAPER = 255;
/** Levels a stop may be off the line between its neighbours and not be needed. */
const SLACK = 1.5;

/** What is under it, back to front. `alphaAt`: how solid it is at a point. */
export type Below = { path: Path2D; box: Box; rgb: readonly number[]; isInside: boolean; alphaAt: (x: number, y: number) => number };
export type Box = { x: number; y: number; width: number; height: number };
export type Inside = { path: Path2D; box: Box; below: readonly Below[] };

export const rgbOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (rgb: readonly number[]) => `#${rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The line of STEPS stretches closest to what was seen at each place, for each of the values seen there. */
function fitted(seen: readonly { at: number; values: readonly number[] }[], many: number): number[][] {
	const own = new Float64Array(STEPS + 1), next = new Float64Array(STEPS + 1), sums = Array.from({ length: many }, () => new Float64Array(STEPS + 1)), stiff = seen.length * 1e-4;
	for (const { at, values } of seen) {
		const i = Math.min(STEPS - 1, Math.floor(at * STEPS)), u = at * STEPS - i;
		own[i] += (1 - u) * (1 - u); own[i + 1] += u * u; next[i] += u * (1 - u);
		sums.forEach((sum, k) => { sum[i] += (1 - u) * values[k]; sum[i + 1] += u * values[k]; });
	}
	// Where nothing was seen, as its neighbours.
	for (let i = 0; i < STEPS; i++) { own[i] += stiff; own[i + 1] += stiff; next[i] -= stiff; }
	for (let i = 1; i <= STEPS; i++) {
		const k = next[i - 1] / own[i - 1];
		own[i] -= k * next[i - 1];
		for (const sum of sums) sum[i] -= k * sum[i - 1];
	}
	return sums.map(sum => {
		const out: number[] = [];
		for (let i = STEPS; i >= 0; i--) out[i] = (sum[i] - (i < STEPS ? next[i] * out[i + 1] : 0)) / own[i];
		return out;
	});
}

/** The fewest steps that tell the same. */
function fewest(values: readonly (readonly number[])[], from = 0, to = values.length - 1): number[] {
	let worst = SLACK, at = -1;
	for (let i = from + 1; i < to; i++) {
		const off = Math.max(...values[i].map((v, k) => Math.abs(v - (values[from][k] + (values[to][k] - values[from][k]) * (i - from) / (to - from)))));
		if (off > worst) { worst = off; at = i; }
	}
	return at < 0 ? [from, to] : [...fewest(values, from, at), ...fewest(values, at, to).slice(1)];
}

/** `along`: how far a point is from its light to its dark; `solid`: how solid its ink is there. Null when there is nothing to see of it. */
export function insideStops(pieces: readonly Inside[], color: string, along: (x: number, y: number) => number, solid: (at: number) => number): Stop[] | null {
	const ctx = document.createElement('canvas').getContext('2d')!, seen: { at: number; values: number[] }[] = [];
	for (const { path, box, below } of pieces) {
		for (let i = 0; i < SIDE * SIDE; i++) {
			const x = box.x + box.width * (i % SIDE + 0.5) / SIDE, y = box.y + box.height * (Math.floor(i / SIDE) + 0.5) / SIDE;
			if (!ctx.isPointInPath(path, x, y)) continue;
			// The ink there, as the canvas lays it: how solid, and its colour times that.
			let alpha = 0, ink = [0, 0, 0];
			for (const b of below) {
				if (x < b.box.x || y < b.box.y || x > b.box.x + b.box.width || y > b.box.y + b.box.height || !ctx.isPointInPath(b.path, x, y)) continue;
				const a = b.alphaAt(x, y), over = b.isInside ? a * alpha : a;
				ink = ink.map((v, c) => v * (1 - a) + b.rgb[c] * over);
				if (!b.isInside) alpha = a + alpha * (1 - a);
			}
			seen.push({ at: along(x, y), values: [alpha, ...ink] });
		}
	}
	if (!seen.length) return null;
	const own = rgbOf(color), [alphas, ...inks] = fitted(seen, 4);
	const steps = alphas.map((fit, i) => {
		const under = Math.min(1, Math.max(0, fit)), a = solid(i / STEPS);
		const paper = inks.map(ink => Math.min(PAPER, Math.max(0, ink[i] + (1 - under) * PAPER)));
		// On white paper, from what is seen without it to what has to be seen with it.
		const change = own.map((v, c) => a * (under * v - Math.max(0, inks[c][i])));
		const alpha = Math.min(1, Math.max(a * under, ...change.map((d, c) => (d < 0 ? -d / Math.max(1, paper[c]) : d / Math.max(1, PAPER - paper[c])))));
		return { alpha, rgb: alpha < 1e-3 ? own : change.map((d, c) => Math.min(PAPER, Math.max(0, paper[c] + d / alpha))) };
	});
	return fewest(steps.map(s => [s.alpha * 255, ...s.rgb.map(v => v * s.alpha)])).map(i => ({ at: i / STEPS, color: hexOf(steps[i].rgb), alpha: steps[i].alpha }));
}
