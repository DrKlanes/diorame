// The name of what is under the pointer, and its shortcut. One label for the whole interface, moved by hand: it follows a drag.
// With the finger it never comes up on its own; it only says the name of what has just been chosen.
import { clamp } from './springs';

export type Tip = { text: string; shortcut?: string; color?: string };
type Box = { left: number; right: number; top: number; bottom: number };

const HOVER_MS = 420, MARGIN = 8;
let label: HTMLElement | null = null;
let waiting = 0, hiding = 0;
/** What is written was said by a press, for a while: it is not the name of what is under the pointer. */
let isSaying = false;

export function setTipElement(el: HTMLElement | null) { label = el; if (!el) { clearTimeout(waiting); clearTimeout(hiding); } }

export function hideTip() {
	clearTimeout(waiting);
	clearTimeout(hiding);
	isSaying = false;
	label?.classList.remove('nu-on');
}

function write({ text, shortcut, color }: Tip): { el: HTMLElement; w: number; h: number } | null {
	if (!label) return null;
	const [dot, name, key] = label.children as unknown as HTMLElement[];
	dot.style.display = color ? '' : 'none';
	dot.style.background = color ?? '';
	name.textContent = text;
	key.textContent = shortcut ?? '';
	key.style.display = shortcut ? '' : 'none';
	return { el: label, w: label.offsetWidth, h: label.offsetHeight };
}

function put({ el, w, h }: { el: HTMLElement; w: number; h: number }, x: number, y: number, ms: number) {
	el.style.transform = `translate(${Math.round(clamp(x, MARGIN, innerWidth - w - MARGIN))}px,${Math.round(clamp(y, MARGIN, innerHeight - h - MARGIN))}px)`;
	el.classList.add('nu-on');
	clearTimeout(waiting);
	clearTimeout(hiding);
	isSaying = ms > 0;
	if (ms) hiding = window.setTimeout(hideTip, ms);
}

/** Above a box. `ms`: how long it stays (0: until it is hidden). */
export function tipAbove(box: Box, tip: Tip, ms = 900) {
	const size = write(tip);
	if (size) put(size, (box.left + box.right - size.w) / 2, box.top - size.h - 9, ms);
}

export type Side = 'below' | 'right';
/** Beside a box, where it does not cover what the hand is going for next: a row at the top, a column at the left. `ms`, as above. */
export function tipBeside(side: Side, box: Box, tip: Tip, ms = 0) {
	const size = write(tip);
	if (!size) return;
	if (side === 'below') put(size, (box.left + box.right - size.w) / 2, box.bottom + 11, ms);
	else put(size, box.right + 11, (box.top + box.bottom - size.h) / 2, ms);
}

/** Outside a fan of radius `r` around a corner, where the hand does not cover it. */
export function tipAround(cornerX: number, cornerY: number, r: number, angle: number, tip: Tip, ms = 900) {
	const size = write(tip);
	if (!size) return;
	const a = clamp(angle, .3, 1.32), c = Math.cos(a), s = Math.sin(a), d = r + 13 + size.w / 2 * c + size.h / 2 * s;
	put(size, cornerX - c * d - size.w / 2, cornerY - s * d - size.h / 2, ms);
}

/** Mouse or Pencil in the air: the name comes up when they stop over something. `show` finds it and puts it. */
export function nameOnHover(el: HTMLElement | SVGElement, show: (target: Element) => void): () => void {
	// Letting go of a press gives the pointer back to what is under it, and the browser says so with a `pointerover` of its own: nobody
	// has gone anywhere, and it does not take away what the press has just said.
	let isBack = false;
	const up = () => { isBack = true; };
	const over = (event: Event) => {
		const e = event as PointerEvent, wasBack = isBack;
		if (e.pointerType === 'touch' || e.buttons) return;
		isBack = false;
		if (wasBack && isSaying) return;
		clearTimeout(waiting);
		label?.classList.remove('nu-on');
		waiting = window.setTimeout(show, HOVER_MS, e.target);
	};
	el.addEventListener('pointerup', up);
	el.addEventListener('pointerover', over);
	el.addEventListener('pointerleave', hideTip);
	return () => { el.removeEventListener('pointerup', up); el.removeEventListener('pointerover', over); el.removeEventListener('pointerleave', hideTip); };
}
