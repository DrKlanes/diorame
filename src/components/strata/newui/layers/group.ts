// Several layers at once, in depth: taken all the same distance, past the ones in their way (pushSeveral), and nearer or further from
// one another (spreadOf). The rules are those of one (push.ts), for the whole of them: what stops one stops all.
import { MAX_LAYER_POSITION, MIN_LAYER_GAP } from '../../../../utils/layerDepth';
import { clamp } from '../springs';
import { giveOf, jumpOf, MAGNET, round3, type Pushed } from './push';

const GAP = MIN_LAYER_GAP;
/** What two decimal numbers may miss one another by. */
const HAIR = 1e-6;
/** The marks of the rail hold what comes close, and so does where it was: whichever is nearer, and a px from where it was, that one. */
export function holdAt(wanted: number, was: number): number {
	const back = Math.abs(wanted - was), mark = Math.round(wanted), far = Math.abs(wanted - mark);
	return back < .04 || (back < MAGNET && back <= far) ? was : far < MAGNET ? mark : wanted;
}

/** The order, as far forward as `d` takes those chosen. Backwards it is the same, seen from the other end. */
function forward(sites: readonly number[], order: readonly number[], chosen: readonly number[], d: number, jump: number): number[] {
	const n = order.length, is = (l: number) => chosen.includes(l);
	/** How far those chosen can go in that order without leaving the rail, at the front and at the back. */
	const front = (o: readonly number[]) => Math.min(...o.map((l, i) => (is(l) ? MAX_LAYER_POSITION - GAP * (n - 1 - i) - sites[l] : Infinity)));
	const back = (o: readonly number[]) => Math.max(...o.map((l, i) => (is(l) ? GAP * i - sites[l] : -Infinity)));
	let o = [...order];
	for (;;) {
		// The first one in the way of any of them.
		let at = -1;
		for (let i = 0; i < n - 1; i++) if (is(o[i]) && !is(o[i + 1]) && (at < 0 || sites[o[i + 1]] - sites[o[i]] < sites[o[at + 1]] - sites[o[at]])) at = i;
		if (at < 0) return o;
		const x = sites[o[at + 1]] - sites[o[at]], next = [...o];
		// One it has already passed backwards is passed again, at the latest, where the hand began.
		if (d < (x < 0 ? Math.min(x + jump, -MAGNET) : x + jump)) return o;
		[next[at], next[at + 1]] = [next[at + 1], next[at]];
		// Between two of them that are close together there may be no room for it: then whoever comes behind passes the one it has in front.
		for (let i = at, free = 1; i > 0; i--) {
			const l = next[i - 1];
			if (!is(l)) { free++; continue; }
			const ahead = next.slice(i).find(is)!;
			if (sites[ahead] - sites[l] + HAIR >= GAP * (free + 1)) break;
			[next[i - 1], next[i]] = [next[i], next[i - 1]];
			// It is now one place further on; whoever is behind it has one more in front.
			free = 1;
		}
		if (Math.max(x - GAP, back(next)) > front(next) + HAIR) return o;
		o = next;
	}
}

/** As push(), with `chosen` in the hand: `moving` is the one it holds, and `d` how far it asks for it, in positions. `holds`: false for the keyboard, that goes by steps. */
export function pushSeveral(sites: readonly number[], order: readonly number[], chosen: readonly number[], moving: number, d: number, unit: number, crosses = true, holds = true): Pushed {
	const n = order.length, jump = jumpOf(unit), is = (l: number) => chosen.includes(l);
	let o = [...order];
	// Back where the hand began, each one in its place, also when they could not all go back one by one.
	if (Math.abs(d) < MAGNET) o.sort((a, b) => a - b);
	else if (crosses) {
		o = forward(sites, o, chosen, d, jump);
		o = forward(sites.map(p => MAX_LAYER_POSITION - p), o.reverse(), chosen, -d, jump).reverse();
	}
	let from = -Infinity, to = Infinity, low = -Infinity, high = Infinity, behind = -1, ahead = -1;
	o.forEach((l, i) => {
		if (!is(l)) return;
		low = Math.max(low, GAP * i - sites[l]);
		high = Math.min(high, MAX_LAYER_POSITION - GAP * (n - 1 - i) - sites[l]);
		for (let k = i - 1; k >= 0; k--) if (!is(o[k]) && sites[o[k]] + GAP - sites[l] > from) { from = sites[o[k]] + GAP - sites[l]; behind = o[k]; }
		for (let k = i + 1; k < n; k++) if (!is(o[k]) && sites[o[k]] - GAP - sites[l] < to) { to = sites[o[k]] - GAP - sites[l]; ahead = o[k]; }
	});
	const held = holds ? holdAt(sites[moving] + d, sites[moving]) - sites[moving] : d;
	const by = round3(clamp(from > to ? (from + to) / 2 : clamp(held, from, to), low, high));
	const positions = o.map(l => (is(l) ? round3(sites[l] + by) : sites[l]));
	// The others keep their place while there is room; where there is not, they step aside just enough.
	for (let k = 1; k < n; k++) if (!is(o[k])) positions[k] = Math.max(positions[k], positions[k - 1] + GAP);
	for (let k = n - 2; k >= 0; k--) if (!is(o[k])) positions[k] = Math.min(positions[k], positions[k + 1] - GAP);
	const up = d > to && to <= high + HAIR, down = d < from && from >= low - HAIR;
	return { order: o, positions: positions.map(round3), caught: up ? ahead : down ? behind : null, give: up ? giveOf(d - to, unit) : down ? -giveOf(from - d, unit) : 0 };
}

/**
 * Nearer or further from one another, in proportion, with the one at the other end still. `wanted`: where the hand asks for the one at this
 * `end` of them. The rest do not move, and they go past no one: whatever stops one stops all.
 */
export function spreadOf(sites: readonly number[], chosen: readonly number[], end: 'front' | 'back', wanted: number): number[] {
	const own = [...chosen].sort((a, b) => a - b), first = own[0], last = own[own.length - 1];
	const still = sites[end === 'front' ? first : last], moving = sites[end === 'front' ? last : first], span = moving - still;
	let least = 0, most = Infinity;
	for (const l of own) for (const by of [-1, 1]) {
		const other = l + by, off = sites[l] - still;
		if (other < 0 || other >= sites.length) continue;
		if (own.includes(other)) { least = Math.max(least, GAP / Math.abs(sites[other] - sites[l])); continue; }
		const k = (sites[other] - by * GAP - still) / off;
		if (!off) continue;
		if (off * by > 0) most = Math.min(most, k); else least = Math.max(least, k);
	}
	const k = clamp((clamp(wanted, 0, MAX_LAYER_POSITION) - still) / span, Math.min(1, least), Math.max(1, most));
	return sites.map((p, l) => (own.includes(l) ? round3(still + (p - still) * k) : p));
}
