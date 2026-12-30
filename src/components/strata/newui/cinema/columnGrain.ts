// The grain of a column of the effects (columns.ts): dots of the opposite colour that say how much of it there is. Each dot has one place
// and one strength from which it is there: the taller the column, the more of them, higher up and among the ones there were. They are drawn
// once, in a few pictures side by side that every column shares, each with the dots that are added to the ones before: what moves with the
// hand is only how much each picture is seen.
import { clamp } from '../springs';
import { DOT, dice, onTheme, theme } from '../grain';

/** How wide a column is, and how much of it is left clean on top, for its icon and its mark. */
export const WIDE = 32, CLEAN = 37;
/** The clean ink of a column with everything there is, the highest a dot gets. */
export const MOST = 133;
/** Under the nothing of one that goes both ways the column gets shorter: its dots pile up here, that is the room it always has. */
export const PILE = 29;
/** Between which rooms (px) each picture has its dots. It comes in around the last of them, when there is place for all of its dots. */
const STEPS = [0, 4, 9, 15, 24, 37, 54, 76, 102, MOST], PILE_STEPS = [0, .12, .3, .6, 1];
export const RISING = STEPS.length - 1, PILING = PILE_STEPS.length - 1;
/** Dots a px at the foot with everything, and how fast the foot fills. */
const DENSITY = .85, FILL = .36;
/** How they get fewer upwards, from the foot (0) to the last one (1): most of them low, and a few all the way. */
const fall = (u: number) => .6 * (1 - u) ** 2.4 + .4 * (1 - u) ** .8;
const INK = { light: 'rgb(247 245 240 / .62)', dark: 'rgb(27 27 26 / .66)' };

/** Dots a px at this height, with this much clean ink. */
export const grainAtHeight = (up: number, room: number) => (up < room ? DENSITY * Math.min(1, room / MOST) ** FILL * fall(up / room) : 0);
/** The same in the pile, with this much of the strength (0 to 1). */
export const pileAtHeight = (up: number, share: number) => (up < PILE ? DENSITY * share ** .7 * (1 - up / PILE) ** .6 : 0);

const seen = (steps: number[], k: number, x: number) => {
	const from = (steps[k] + steps[k + 1]) / 2, to = k + 2 < steps.length ? (steps[k + 1] + steps[k + 2]) / 2 : steps[k + 1];
	return clamp((x - from) / (to - from), 0, 1);
};
/** How much each picture is seen: `room`, the clean ink there is; `pile`, how far under its nothing it is, in one that goes both ways. */
export const seenAt = (k: number, room: number, pile: number) => (k < RISING ? seen(STEPS, k, room) : seen(PILE_STEPS, k - RISING, pile));

type Dot = { x: number; up: number; /** The picture it is in. */ k: number };
/** The dots, always the same ones: none on top of another, that would be a stain. */
export function dots(): Dot[] {
	const roll = dice(19), all: Dot[] = [];
	const sow = (tall: number, steps: number[], from: number, at: (up: number, of: number) => number) => {
		const mine: Dot[] = [], most = DENSITY;
		for (let n = Math.round(WIDE * tall * most); n > 0; n--) {
			const x = roll() * WIDE, up = roll() * tall, needs = roll() * most, k = steps.findIndex((s, i) => i > 0 && at(up, s) > needs) - 1;
			if (k >= 0 && !mine.some(d => Math.hypot(d.x - x, d.up - up) < 2.2 * DOT)) mine.push({ x, up, k: from + k });
		}
		all.push(...mine);
	};
	sow(MOST, STEPS, 0, grainAtHeight);
	sow(PILE, PILE_STEPS, RISING, pileAtHeight);
	return all;
}

let url = '';
function draw() {
	const mine = theme(), canvas = document.createElement('canvas'), k = Math.min(3, Math.max(1, Math.ceil(devicePixelRatio))), g = canvas.getContext('2d')!;
	canvas.width = WIDE * (RISING + PILING) * k; canvas.height = MOST * k;
	g.scale(k, k);
	g.fillStyle = INK[mine];
	g.beginPath();
	for (const d of dots()) { const x = d.k * WIDE + clamp(d.x, DOT, WIDE - DOT), y = MOST - Math.max(d.up, DOT); g.moveTo(x + DOT, y); g.arc(x, y, DOT, 0, 7); }
	g.fill();
	canvas.toBlob(blob => {
		if (!blob || mine !== theme()) return;
		URL.revokeObjectURL(url);
		url = URL.createObjectURL(blob);
		document.documentElement.style.setProperty('--nu-column-grain', `url(${url})`);
	});
}

/** From here on, every column has its grain. */
export function growColumnGrain(): void {
	onTheme(draw);
	draw();
}
