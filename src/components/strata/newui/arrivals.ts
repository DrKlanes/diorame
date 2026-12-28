// ?perf=1 only: whether the last stroke reached the canvas, and how long after the last button. It only looks: capture listeners
// on the window, passive, that change nothing of what the canvas receives.
import { PEN_SLIP } from './press';
import { steppedAside } from './zones';

export type Arrival = {
	n: number;
	/** `drawn`: it began and ended. `cut`: Safari cancelled it. `ignored`: it arrived and no stroke began. `late`: it moved on the
	 *  canvas and its beginning never came. `button`: it was drawn from a button. */
	end: 'drawn' | 'cut' | 'ignored' | 'late' | 'button';
	/** From lifting off the last button to touching the canvas, and which one it was. */
	since: number | null; button: string;
	/** From the contact itself to the page hearing of it. */
	held: number;
};

const onCanvas = (e: Event) => (e.target as Element).hasAttribute?.('data-drawing-canvas');
const nameOf = (el: Element) => el.closest('button, [role=button], [role=slider], [data-place]')?.getAttribute('aria-label') ?? '';

export function watchArrivals(hear: (a: Arrival) => void): () => void {
	let n = 0, buttonAt: number | null = null, button = '';
	let press: { id: number; x: number; y: number; name: string } | null = null;
	let stroke: { id: number; since: number | null; held: number; began: boolean; late: boolean } | null = null;
	const begin = (e: PointerEvent, late: boolean) => {
		stroke = { id: e.pointerId, since: buttonAt === null ? null : performance.now() - buttonAt, held: Math.max(0, performance.now() - e.timeStamp), began: false, late };
	};
	const finish = (end: Arrival['end']) => {
		if (stroke) hear({ n: ++n, end, since: stroke.since, held: stroke.held, button });
		stroke = null;
		buttonAt = null;
	};
	const down = (e: PointerEvent) => {
		if (onCanvas(e)) { if (!stroke) begin(e, false); return; }
		const name = nameOf(e.target as Element);
		press = name ? { id: e.pointerId, x: e.clientX, y: e.clientY, name } : null;
	};
	const move = (e: PointerEvent) => {
		if (stroke?.id === e.pointerId) stroke.began ||= steppedAside();
		else if (!stroke && !press && e.buttons && onCanvas(e)) begin(e, true);
	};
	const up = (e: PointerEvent) => {
		if (stroke?.id === e.pointerId) { finish(stroke.late ? 'late' : stroke.began || steppedAside() ? 'drawn' : 'ignored'); return; }
		if (press?.id !== e.pointerId) return;
		button = press.name;
		buttonAt = performance.now();
		if (e.pointerType === 'pen' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > PEN_SLIP * 2) hear({ n: ++n, end: 'button', since: null, held: 0, button });
		press = null;
	};
	const cancel = (e: PointerEvent) => { if (stroke?.id === e.pointerId) finish('cut'); else if (press?.id === e.pointerId) press = null; };
	const heard = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', cancel]] as const;
	for (const [type, on] of heard) window.addEventListener(type, on, { capture: true, passive: true });
	return () => { for (const [type, on] of heard) window.removeEventListener(type, on, { capture: true }); };
}
