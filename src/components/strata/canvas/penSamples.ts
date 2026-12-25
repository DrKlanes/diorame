/** A move that comes this many ms after the one before is late: a frame took too long. */
const LATE = 24;
/** Ms between two samples taken from a late move: about those of a frame on time. */
const EVERY = 12;

type Move = { timeStamp: number; clientX: number; clientY: number };

let drawn: object | null = null, last = 0;

/**
 * Where the pen went between its last move and this one, if this one is late. The browser gives one move per frame: when a
 * frame takes long, what the pen did meanwhile comes inside the next move, and without it a circle would be a polygon. On
 * time there is nothing to add. `stroke`: the stroke being drawn, whichever object it is.
 */
export function lostSamples(move: Move & { getCoalescedEvents?: () => Move[] }, stroke: object): Move[] {
	// Only on https (and localhost): a page opened over the wifi does not have them.
	const inside = move.getCoalescedEvents?.() ?? [], out: Move[] = [];
	let since = drawn === stroke ? last : (inside[0] ?? move).timeStamp;
	drawn = stroke;
	last = move.timeStamp;
	if (!(last - since > LATE)) return out;
	for (const m of inside) {
		if (m.timeStamp - since < EVERY || last - m.timeStamp < EVERY) continue;
		out.push(m);
		since = m.timeStamp;
	}
	return out;
}
