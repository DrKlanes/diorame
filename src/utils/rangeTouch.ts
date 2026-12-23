// A finger or the Pencil on any slider of the app (v3.32.8). Safari on iPad and iPhone only answers a touch that starts on
// the handle (WebKit, SliderThumbElement::handleTouchStart): on the track nothing moves, and the slider reads as broken.
// Here the whole slider answers, as it does with a mouse: a tap goes to that point, a sideways drag follows the finger.
// A drag that starts up or down is the panel's scroll (`touch-action: pan-y`, globals.css) and changes no value.
// One listener for every <input type="range">: it writes the value and sends the input's own events, so each slider's
// handlers (and its undo step, on `change`) run as with a mouse. The mouse and the keyboard stay the browser's.
// While a finger is down the browser's own events are held back: Chrome moves the slider as the finger lands, before
// anyone can tell a scroll from a drag, and a preview opened then (the brush's thickness) would have no end to close it.

/** px a finger may wander and still be a tap; past them, sideways, it is a drag. */
const SLOP = 4;

/** The value under `x`: the handle's centre travels the slider less the handle's own width, as the browser draws it. */
export function valueAt(x: number, box: { left: number; width: number }, thumb: number, { min, max, step }: { min: number; max: number; step: number }): number {
	const room = box.width - thumb;
	const share = room > 0 ? Math.min(1, Math.max(0, (x - box.left - thumb / 2) / room)) : 0;
	const last = Math.floor((max - min) / step + 1e-9);   // the browser takes no step past the maximum
	const steps = Math.min(last, Math.round(share * (max - min) / step));
	return Number((min + steps * step).toFixed(6));
}

const numberOr = (text: string, fallback: number) => { const n = parseFloat(text); return Number.isFinite(n) ? n : fallback; };
// The prototype's setter: React keeps its own on the element, and would take the change for one it made.
const put = (el: HTMLInputElement, value: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value); };

export function installRangeTouch(doc: Document = document): void {
	// `told`: the last value sent to the slider's handlers, null before any. The element may show another one: the browser
	// moved it by itself, or React put it back on a value within bounds.
	// `box`: where the slider was when the finger landed. «Mixto» loses its padlock halfway through a drag, and the pill with
	// the slider in it shifts under the finger.
	let held: { el: HTMLInputElement; box: { left: number; width: number }; id: number; type: string; x: number; y: number; drags: boolean; from: string; told: string | null } | null = null;
	const own = (e: TouchEvent) => { if (held?.drags && e.cancelable) e.preventDefault(); };   // or the browser's own drag answers too
	const moveTo = (x: number) => {
		const { el } = held!;
		const thumb = numberOr(getComputedStyle(el).getPropertyValue('--thumb'), 16);
		const to = String(valueAt(x, held!.box, thumb, { min: numberOr(el.min, 0), max: numberOr(el.max, 100), step: numberOr(el.step, 1) }));
		if (to === el.value && to === (held!.told ?? held!.from)) return;
		put(el, to);
		held!.told = to;
		el.dispatchEvent(new Event('input', { bubbles: true }));
	};
	const letGo = () => {
		if (!held) return;
		const { el, from, told } = held;
		held = null;
		el.removeEventListener('touchmove', own);
		if (told !== null) el.dispatchEvent(new Event('change', { bubbles: true }));
		else if (el.value !== from) put(el, from);   // a scroll: back to where it was, and nobody heard it move
	};

	doc.addEventListener('pointerdown', e => {
		// Its end never arrived: a second finger is not primary. The palm under the Pencil is, of another type, and ends nothing.
		if (held && e.isPrimary && e.pointerType === held.type) letGo();
		const el = e.target;
		if (held || e.pointerType === 'mouse' || !(el instanceof HTMLInputElement) || el.type !== 'range' || el.disabled) return;
		held = { el, box: el.getBoundingClientRect(), id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, drags: false, from: el.value, told: null };
		el.addEventListener('touchmove', own, { passive: false });
	}, true);
	doc.addEventListener('pointermove', e => {
		if (!held || e.pointerId !== held.id) return;
		const dx = Math.abs(e.clientX - held.x), dy = Math.abs(e.clientY - held.y);
		if (!held.drags && dx > SLOP && dx > dy) held.drags = true;
		if (held.drags) moveTo(e.clientX);
	}, true);
	// In the capture phase, before the handlers that close an undo step on `pointerup`.
	doc.addEventListener('pointerup', e => {
		if (!held || e.pointerId !== held.id) return;
		if (held.drags || Math.hypot(e.clientX - held.x, e.clientY - held.y) <= SLOP) moveTo(e.clientX);
		letGo();
	}, true);
	// The panel took the finger to scroll.
	doc.addEventListener('pointercancel', e => { if (held && e.pointerId === held.id) letGo(); }, true);
	for (const type of ['input', 'change']) {
		doc.addEventListener(type, e => { if (held && e.isTrusted && e.target === held.el) e.stopImmediatePropagation(); }, true);
	}
}
