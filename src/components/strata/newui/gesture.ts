// The one gesture of everything that has a strength: a tap does something, a drag sets how much. The viewfinder, what goes around it,
// the separation between layers and the effects all take it from here: to feel it differently on the iPad, this is the place.
import { useState } from 'react';
import type { Control } from './press';
import { clamp } from './springs';

export const DIAL = {
	/** Pencil and mouse, in px: a tap up to `tap`, a drag from `drag`, and in between, nothing. */
	tap: 7, drag: 10,
	/** The same with a finger, that shakes more, and how long it may stay and still be a tap (ms). */
	finger: { tap: 10, drag: 12, ms: 500 },
	/** How long what has just been set stays written, and what has to be read (ms). */
	sayMs: 1100, noticeMs: 1800,
	/** Px of a drag from one end to the other. Fewer: faster and less fine. */
	range: { speed: 128, focal: 200, distance: 280, spacing: 150, effect: 130, option: 200 },
	/** Px of a drag from one step of the handheld to the next. */
	handStep: 26,
	/** The same from one step of an option to the next, while the whole of it takes no more than its range. */
	optionStep: 26,
};

/** What a press on one of them does. `noFinger`: a finger only taps it. */
export const dial = (tap: (() => void) | undefined, drag?: Pick<NonNullable<Control['drag']>, 'begin' | 'move' | 'end' | 'noFinger'>): Control =>
	({ tap, still: DIAL.tap, finger: DIAL.finger, drag: drag && { ...drag, from: DIAL.drag } });

/** A drag, as what it sets: it starts where it becomes a drag, not where it was pressed, and up or to the right is more. One so quick, or a
 *  screen so slow, that it is over in one picture counts for all it went. */
export function dragOf(start: () => (d: number) => void, moved: () => void, ended: () => void) {
	let set: ((d: number) => void) | null = null, from: number | null = null, slack = 0;
	return {
		begin: (by: 'mouse' | 'pen' | 'touch') => { set = start(); from = null; slack = by === 'touch' ? DIAL.finger.drag : DIAL.drag; },
		move: (dx: number, dy: number) => { const d = dx - dy; from ??= clamp(d, -slack, slack); set?.(d - from); moved(); },
		end: ended,
	};
}

/** Whether something of this kind has ever been dragged in this browser: until then, its mark says that it moves. */
export function useDragged(key: string): [boolean, () => void] {
	const [is, set] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
	return [is, () => { if (is) return; set(true); try { localStorage.setItem(key, '1'); } catch { /* it will be shown again */ } }];
}
