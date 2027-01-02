// The name of what is under the pointer, and its shortcut. One label for the whole interface, moved by hand: it follows a drag.
// With the finger it never comes up on its own; it only says the name of what has just been chosen.
import { clamp } from './springs';

export type Tip = { text: string; shortcut?: string; color?: string };
type Box = { left: number; right: number; top: number; bottom: number };

const HOVER_MS = 420, MARGIN = 8;
let label: HTMLElement | null = null;
let waiting = 0, hiding = 0;
/** Until when what it says is a notice, and not a name (performance.now()): it is read whole, whatever the pointer does over the button. */
let notice = 0;

export function setTipElement(el: HTMLElement | null) { label = el; if (!el) { clearTimeout(waiting); clearTimeout(hiding); } }

export function hideTip() {
	clearTimeout(waiting);
	clearTimeout(hiding);
	notice = 0;
	label?.classList.remove('nu-on');
}

// A drag says something else on every step. Putting a new text in, or a class that was already there, makes the browser look again at
// the styles of the whole page (the rules with :has(), globals.css): what is there is changed, and only what is not the same.
function say(el: HTMLElement, text: string) {
	const now = el.firstChild as Text | null;
	if (!now) el.textContent = text;
	else if (now.data !== text) now.data = text;
}

function write({ text, shortcut, color }: Tip): { el: HTMLElement; w: number; h: number } | null {
	if (!label) return null;
	const [dot, name, key] = label.children as unknown as HTMLElement[];
	dot.style.display = color ? '' : 'none';
	dot.style.background = color ?? '';
	say(name, text);
	say(key, shortcut ?? '');
	key.style.display = shortcut ? '' : 'none';
	return { el: label, w: label.offsetWidth, h: label.offsetHeight };
}

function put({ el, w, h }: { el: HTMLElement; w: number; h: number }, x: number, y: number, ms: number) {
	el.style.transform = `translate(${Math.round(clamp(x, MARGIN, innerWidth - w - MARGIN))}px,${Math.round(clamp(y, MARGIN, innerHeight - h - MARGIN))}px)`;
	if (!el.classList.contains('nu-on')) el.classList.add('nu-on');
	clearTimeout(waiting);
	clearTimeout(hiding);
	notice = ms && performance.now() + ms;
	if (ms) hiding = window.setTimeout(hideTip, ms);
}

/** Above a box. `ms`: how long it stays (0: until it is hidden). `buttons`: if it would cover any of them, above them all. `before`: what it does not go past. */
export function tipAbove(box: Box, tip: Tip, ms = 900, buttons: Box[] = [], before = Infinity) {
	const size = write(tip);
	if (!size) return;
	const x = Math.min((box.left + box.right - size.w) / 2, before - size.w), y = box.top - size.h - 9;
	const covers = buttons.some(b => b.left < x + size.w && b.right > x && b.top < y + size.h && b.bottom > y);
	put(size, x, covers ? Math.min(...buttons.map(b => b.top)) - size.h - 9 : y, ms);
}

export type Side = 'above' | 'below' | 'right' | 'left';
/** Beside a box, where it does not cover what the hand is going for next: a row at the top, a column at the left, one at the right. `ms`, as above. */
export function tipBeside(side: Side, box: Box, tip: Tip, ms = 0) {
	const size = write(tip);
	if (!size) return;
	if (side === 'above' || side === 'below') put(size, (box.left + box.right - size.w) / 2, side === 'above' ? box.top - 11 - size.h : box.bottom + 11, ms);
	else put(size, side === 'right' ? box.right + 11 : box.left - 11 - size.w, (box.top + box.bottom - size.h) / 2, ms);
}

/** Under a box of a row at the top, and never past `before`, where there is something else to press. */
export function tipUnder(box: Box, before: number, tip: Tip) {
	const size = write(tip);
	if (size) put(size, Math.min((box.left + box.right - size.w) / 2, before - 11 - size.w), box.bottom + 5, 0);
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
	const over = (event: Event) => {
		const e = event as PointerEvent;
		if (e.pointerType === 'touch' || e.buttons || performance.now() < notice) return;
		clearTimeout(waiting);
		label?.classList.remove('nu-on');
		waiting = window.setTimeout(show, HOVER_MS, e.target);
	};
	const leave = () => { clearTimeout(waiting); if (performance.now() >= notice) hideTip(); };
	el.addEventListener('pointerover', over);
	el.addEventListener('pointerleave', leave);
	return () => { el.removeEventListener('pointerover', over); el.removeEventListener('pointerleave', leave); };
}
