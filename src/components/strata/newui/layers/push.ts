// Moving a layer in depth past the others. On reaching a neighbour it catches on it; pulled a little further, it jumps to the
// other side, and that is what changes the order. Pure numbers: what is done with them, in settle.ts.
import { MAX_LAYER_POSITION, MIN_LAYER_GAP } from '../../../../utils/layerDepth';
import { clamp } from '../springs';

/** How much further it has to be pulled to jump, in px (less when the layers are drawn close together), and how much the two give
 *  way meanwhile. */
const JUMP = { least: 14, most: 26, part: .6 }, GIVE = 7;
export const jumpOf = (unit: number) => clamp(unit * JUMP.part, JUMP.least, JUMP.most) / unit;
/** `far`: how much further than what stops it, in positions. */
export const giveOf = (far: number, unit: number) => GIVE / unit * clamp(far / (jumpOf(unit) + MIN_LAYER_GAP), 0, 1) ** 2;
/** The marks of the rail hold what comes this close. */
export const MAGNET = .13;
export const round3 = (v: number) => Math.round(v * 1000) / 1000 + 0;

export type Pushed = {
	/** The layers from back to front. */
	order: number[];
	/** Where each place of that order stands, 0 to 9. */
	positions: number[];
	/** The neighbour it is caught on, and how far both are pushed, in positions. */
	caught: number | null;
	give: number;
};

/**
 * `crosses`: false for the frames of an animation, whose order is their time: they stop at their neighbours.
 * `sites`: where each layer stood when the gesture began. `order`: the one it has reached so far (coming back takes the same pull
 * as going). `moving`: the layer in hand, `wanted`: where the hand asks for it, `unit`: px from one position to the next.
 */
export function push(sites: readonly number[], order: readonly number[], moving: number, wanted: number, unit: number, crosses = true): Pushed {
	const o = [...order], n = o.length, jump = jumpOf(unit);
	let i = o.indexOf(moving);
	while (crosses && i < n - 1 && wanted >= sites[o[i + 1]] + jump) { o[i] = o[i + 1]; o[++i] = moving; }
	while (crosses && i > 0 && wanted <= sites[o[i - 1]] - jump) { o[i] = o[i - 1]; o[--i] = moving; }
	const behind = o[i - 1], ahead = o[i + 1];
	const from = behind === undefined ? 0 : sites[behind] + MIN_LAYER_GAP, to = ahead === undefined ? MAX_LAYER_POSITION : sites[ahead] - MIN_LAYER_GAP;
	const mark = Math.round(wanted), held = Math.abs(wanted - mark) < MAGNET ? mark : wanted;
	const positions = o.map(l => sites[l]);
	// Everyone keeps their place while there is room; where there is not, they step aside just enough.
	positions[i] = clamp(from > to ? (from + to) / 2 : clamp(held, from, to), MIN_LAYER_GAP * i, MAX_LAYER_POSITION - MIN_LAYER_GAP * (n - 1 - i));
	for (let k = i - 1; k >= 0; k--) positions[k] = Math.min(positions[k], positions[k + 1] - MIN_LAYER_GAP);
	for (let k = i + 1; k < n; k++) positions[k] = Math.max(positions[k], positions[k - 1] + MIN_LAYER_GAP);
	const up = ahead !== undefined && wanted > to, down = behind !== undefined && wanted < from;
	const far = up ? wanted - to : down ? from - wanted : 0;
	return { order: o, positions: positions.map(round3), caught: up ? ahead : down ? behind : null, give: (up ? 1 : -1) * giveOf(far, unit) };
}
