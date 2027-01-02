// How the new interface is pressed with the Pencil, a finger and the mouse, and how the palm is told from all three.
//
// Pencil and mouse: a button answers when they lift, and a shaky hand does not count as a drag (on iPad a Pencil tap does not
// always end in a «click»). Finger: it opens what it rests on, and chooses only when it lifts, if the contact was small, short
// and almost still. A finger is not listened to at all while the Pencil is down or has just left.
// Once the interface has stepped aside for a stroke none of this is reached: newui.css takes its pointers away.
import { hasPenLeft, type PenTouch } from '../canvas/penStroke';
import { hideTip } from './tip';

/** Knobs, to be calibrated on the iPad: ?perf=1 shows what each contact measured (ContactHud.tsx). */
export const FINGER = {
	/** The wider side of the contact, in CSS px. A fingertip reads about 25 to 50, a thumb up to 70; a resting palm, more. */
	widest: 75,
	/** From touching to lifting, on the screen: a page busy with something else hears of both later. */
	longest: 500,
	/** How far it may slip and still choose. */
	slip: 10,
	/** It has to rest this long before it opens anything, still being small: a palm grows in the meantime. */
	restMs: 70,
	/** Deaf to fingers for this long after the Pencil lifts. */
	afterPenMs: 600,
	/** To start a drag. */
	dragFrom: 12,
};
/** A finger that changes the drawing while it drags is a fingertip (px): narrower than what may press a button. */
export const FINGERTIP = 60;
/** The Pencil's shake, in CSS px: under this it is a tap. */
export const PEN_SLIP = 14;
const MOUSE_SLIP = 5;

export type Drag = {
	begin: (by: 'mouse' | 'pen' | 'touch') => void;
	/** From where it was pressed, and where it is. At most once per frame. */
	move: (dx: number, dy: number, x: number, y: number) => void;
	end: () => void;
	/** It was cut short, or turned out to be a palm. Without it, that ends it too. */
	cancel?: () => void;
	/** Pencil and mouse only. */
	noFinger?: boolean;
	/** A finger wider than this (px) while it drags is a palm: for what changes the drawing. */
	widest?: number;
	/** With the Pencil and the mouse, it follows them from here on (px) and does not wait for more than a shaky hand: what is moved itself. */
	from?: number;
	/** Once it has begun, another finger that comes down beside it does not cut it short: the hand that drags rests on the same panel. */
	goesOn?: boolean;
};
/** What is under a press. `open`: as soon as it is pressed. `tap`: once it has been chosen. */
export type Control = {
	open?: () => void; /** `at`: when it was let go (ms), and not when the page, busy with something else, gets to hear of it. */ tap?: (at: number) => void; drag?: Drag;
	/** Pencil and mouse: it is a tap only if it never went farther than this (px). With a longer `drag.from`, what falls between does nothing. */
	still?: number;
	/** The same for a finger, instead of FINGER's: up to where it is a tap, from where a drag (px), and how long a tap may last (ms). */
	finger?: { tap: number; drag: number; ms: number };
	/** Once it has rested there (FINGER.restMs), and until it leaves, whatever it was. */
	rest?: { on: () => void; off: () => void };
};

type Press = {
	id: number; el: Element; control: Control; finger: boolean; pen: boolean;
	x: number; y: number; nowX: number; nowY: number; at: number; size: number; far: number;
	/** The button that shows it is pressed. */
	shown: Element | null;
	/** It had the capture of its pointer. */
	held: boolean;
	dragging: boolean; frame: number; rest: number;
};

export type ContactReport = { size: number; ms: number; slip: number; chosen: boolean };
let hearReport: ((r: ContactReport) => void) | null = null;
export const onContact = (hear: typeof hearReport) => { hearReport = hear; };

let live: Press | null = null;
let penDown = false, penLeftAt = -Infinity, pressedAt = -Infinity;
const fingers = new Set<number>();
const penTouch: PenTouch = { isListed: false, waiting: null };
/** The contact that has just been turned away, for when what turned it away was not there any more. */
let turnedAway: (() => void) | null = null;

const sizeOf = (e: PointerEvent) => Math.max(e.width || 0, e.height || 0);
export const isPalm = (e: PointerEvent) => sizeOf(e) > FINGER.widest;
const report = (p: Pick<Press, 'size' | 'at' | 'far'>, chosen: boolean) => hearReport?.({ size: p.size, ms: performance.now() - p.at, slip: p.far, chosen });

export const isPressing = () => live !== null;
/** The press that is being answered is a finger's. */
export const isFinger = () => fingers.size > 0;
/** With what the last press was: for whoever is asked what there is under it. */
export const pressedBy = () => by;
let by: 'mouse' | 'pen' | 'touch' = 'mouse';

function drop() {
	if (!live) return;
	const p = live;
	live = null;
	clearTimeout(p.rest);
	p.shown?.classList.remove('nu-pressed');
	cancelAnimationFrame(p.frame);
	if (p.dragging) (p.control.drag!.cancel ?? p.control.drag!.end)();
	p.control.rest?.off();
	if (p.finger) report(p, false);
}

/** What is thought to be down, and what was last found to have left without a word, for ?perf=1. */
export type Pressed = { button: string; by: string; ms: number; pen: boolean; fingers: number; let: string };
let lastLet = '';
const kindOf = (p: Press) => (p.finger ? 'touch' : p.pen ? 'pen' : 'mouse');
const nameOf = (p: Press) => (p.shown ?? p.el).getAttribute('aria-label') ?? p.el.className;
export const pressedNow = (): Pressed =>
	({ button: live ? nameOf(live) : '', by: live ? kindOf(live) : '', ms: live ? performance.now() - live.at : 0, pen: penDown, fingers: fingers.size, let: lastLet });

/** Safari does not always say that a contact has ended (its side bar, its notice of a download, the page left halfway). Whatever was
 *  down then would be for ever, and with it no button would answer again: it is let go as if it had been cancelled. */
function letGo(why: string) {
	if (!live && !penDown && !fingers.size) return;
	lastLet = `${live ? nameOf(live) : penDown ? 'pen' : 'finger'} · ${why}`;
	drop();
	fingers.clear();
	penDown = false;
}
/** The pointer of what is pressed is no longer on the screen, now that this other one starts: there is one Pencil, one mouse and one first finger. */
const hasLeft = (p: Press, e: PointerEvent) => (e.isPrimary && e.pointerType === kindOf(p)) || (p.held && !p.el.hasPointerCapture(p.id));

/** Every contact on the page, so that a finger knows of the Pencil and of the other fingers. Not one listener per move. */
export function watchContacts(): () => void {
	const down = (e: PointerEvent) => {
		turnedAway = null;
		if (live && hasLeft(live, e)) letGo('next contact');
		if (e.pointerType === 'pen') { penDown = true; penTouch.isListed = false; if (live?.finger) drop(); }
		if (e.pointerType !== 'touch') return;
		if (e.isPrimary) fingers.clear();   // the first finger of all: whoever was left here lifted without a word
		fingers.add(e.pointerId);
		if (fingers.size > 1 && live?.finger && !(live.dragging && live.control.drag?.goesOn && live.el.contains(e.target as Node))) drop();
	};
	const up = (e: PointerEvent) => {
		if (e.pointerType === 'pen') { penDown = false; penLeftAt = performance.now(); }
		fingers.delete(e.pointerId);
	};
	// Right after its pointerdown: Safari lists here every contact on the screen, the Pencil too.
	const touched = (e: TouchEvent) => {
		const again = turnedAway, isGone = hasPenLeft(penTouch, e.touches), penLeft = isGone && penDown, alone = e.touches.length === 1 && fingers.size > 1;
		turnedAway = null;
		// Let go by mistake (the window changed in the middle of a stroke), the pen is still here: this other one is the palm.
		if (penTouch.isListed && !isGone) { penDown = true; if (live?.finger) drop(); }
		if (!penLeft && !alone) return;
		const here = [...fingers].slice(-e.touches.length);
		if (penLeft) letGo('not on the screen');
		fingers.clear();
		here.forEach(id => fingers.add(id));
		again?.();
	};
	// The blur of the window, and not the one of whatever had the focus when a button is pressed.
	const lost = (e: Event) => { if (document.visibilityState === 'visible' && (e.type !== 'blur' || e.target === window)) letGo(e.type); };
	const options = { capture: true, passive: true };
	const heard: [EventTarget, string, (e: never) => void][] = [
		[window, 'pointerdown', down], [window, 'pointerup', up], [window, 'pointercancel', up], [window, 'touchstart', touched],
		[window, 'blur', lost], [window, 'resize', lost], [window, 'pageshow', lost], [document, 'visibilitychange', lost],
	];
	for (const [on, type, hear] of heard) on.addEventListener(type, hear as (e: Event) => void, options);
	return () => {
		for (const [on, type, hear] of heard) on.removeEventListener(type, hear as (e: Event) => void, options);
		drop();
		fingers.clear();
		penDown = false;
	};
}

const fingerRefused = (e: PointerEvent) => penDown || performance.now() - penLeftAt < FINGER.afterPenMs || fingers.size > 1 || isPalm(e);

/** Listens to the presses of an element. `find`: what there is under this one, or null. */
export function listen(el: HTMLElement | SVGElement, find: (target: Element, x: number, y: number) => Control | null): () => void {
	const down = (event: Event) => { if ((event as PointerEvent).button <= 0) press(event as PointerEvent); };
	const press = (e: PointerEvent) => {
		pressedAt = performance.now();
		if (live) { turnedAway = () => press(e); return; }
		hideTip();
		const finger = e.pointerType === 'touch';
		by = finger ? 'touch' : e.pointerType === 'pen' ? 'pen' : 'mouse';
		const control = find(e.target as Element, e.clientX, e.clientY);
		if (!control) return;
		const p: Press = {
			id: e.pointerId, el, control, finger, pen: e.pointerType === 'pen', x: e.clientX, y: e.clientY, nowX: e.clientX, nowY: e.clientY,
			at: e.timeStamp, size: sizeOf(e), far: 0, shown: (e.target as Element).closest('[data-option], .nu-key, .nu-eye, .nu-item'), held: false, dragging: false, frame: 0, rest: 0,
		};
		if (finger && fingerRefused(e)) { report(p, false); turnedAway = () => press(e); return; }
		live = p;
		p.shown?.classList.add('nu-pressed');
		try { el.setPointerCapture(e.pointerId); p.held = true; } catch (_) { /* it has already left */ }
		const { open, rest } = control;
		if (!finger) open?.();
		if (rest || (finger && open)) p.rest = window.setTimeout(() => { if (finger) open?.(); rest?.on(); }, FINGER.restMs);
	};

	const slide = () => {
		if (!live) return;
		live.frame = 0;
		live.control.drag!.move(live.nowX - live.x, live.nowY - live.y, live.nowX, live.nowY);
	};
	const move = (event: Event) => {
		const e = event as PointerEvent, p = live;
		if (!p || p.id !== e.pointerId || p.el !== el) return;
		p.nowX = e.clientX; p.nowY = e.clientY;
		p.far = Math.max(p.far, Math.hypot(p.nowX - p.x, p.nowY - p.y));
		if (p.finger) { p.size = Math.max(p.size, sizeOf(e)); if (p.size > ((p.dragging && p.control.drag?.widest) || FINGER.widest)) { drop(); return; } }
		const { drag } = p.control;
		if (!drag || (p.finger && drag.noFinger)) return;
		if (!p.dragging) {
			if (p.far < (p.finger ? p.control.finger?.drag ?? FINGER.dragFrom : drag.from ?? (p.pen ? PEN_SLIP : MOUSE_SLIP))) return;
			p.dragging = true;
			drag.begin(p.finger ? 'touch' : p.pen ? 'pen' : 'mouse');
		}
		p.frame ||= requestAnimationFrame(slide);
	};

	const up = (event: Event) => {
		const e = event as PointerEvent, p = live;
		if (!p || p.id !== e.pointerId || p.el !== el) return;
		pressedAt = performance.now();
		p.nowX = e.clientX; p.nowY = e.clientY;
		p.far = Math.max(p.far, Math.hypot(p.nowX - p.x, p.nowY - p.y));
		if (p.dragging) { cancelAnimationFrame(p.frame); slide(); }
		live = null;
		clearTimeout(p.rest);
		p.shown?.classList.remove('nu-pressed');
		p.control.rest?.off();
		// The next contact belongs to whatever it lands on, from this moment.
		try { el.releasePointerCapture(p.id); } catch (_) { /* already released */ }
		if (p.dragging) { p.control.drag!.end(); if (p.finger) report(p, true); return; }
		if (p.finger) {
			p.size = Math.max(p.size, sizeOf(e));
			const { ms = FINGER.longest, tap = FINGER.slip } = p.control.finger ?? {};
			const chosen = p.size <= FINGER.widest && e.timeStamp - p.at <= ms && p.far <= tap;
			report(p, chosen);
			if (!chosen) return;
			p.control.open?.();
		} else if (p.control.still ? p.far > p.control.still : Math.hypot(p.nowX - p.x, p.nowY - p.y) > PEN_SLIP) return;
		p.control.tap?.(e.timeStamp);
	};
	const gone = (event: Event) => { if (live?.el === el && live.id === (event as PointerEvent).pointerId) drop(); };

	// What is left for the click: the keyboard and the screen reader. The one that follows a press has been answered already.
	const click = (event: Event) => {
		const e = event as MouseEvent;
		if (e.detail > 0 && performance.now() - pressedAt < 700) return;
		const control = find(e.target as Element, e.clientX, e.clientY);
		control?.open?.();
		control?.tap?.(e.timeStamp);
	};
	const key = (event: Event) => {
		const e = event as KeyboardEvent, target = e.target as Element;
		if ((e.key !== 'Enter' && e.key !== ' ') || target.tagName === 'BUTTON' || target.getAttribute('role') !== 'button') return;
		e.preventDefault();
		if (!e.repeat) find(target, 0, 0)?.tap?.(e.timeStamp);
	};
	// An immediate action must not keep the focus, or Space and Enter stop being shortcuts (DiActionButton).
	const keepFocus = (e: Event) => e.preventDefault();

	// As the canvas does with its own (StrataCanvas.tsx): Safari then has no tap of its own to wait for, neither its mouse events
	// nor a second tap, and does not hold back the contact that follows: the first stroke after a button was being lost.
	// Not where the browser has to see the tap itself: what opens its file picker ([data-native]).
	const keepTouch = (e: TouchEvent) => { if (e.cancelable && !(e.target as Element).closest('[data-native]')) e.preventDefault(); };

	const heard: [string, (e: Event) => void][] = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', gone], ['lostpointercapture', gone], ['click', click], ['keydown', key], ['mousedown', keepFocus]];
	for (const [type, hear] of heard) el.addEventListener(type, hear);
	(el as HTMLElement).addEventListener('touchstart', keepTouch, { passive: false });
	return () => {
		for (const [type, hear] of heard) el.removeEventListener(type, hear);
		(el as HTMLElement).removeEventListener('touchstart', keepTouch);
		if (live?.el === el) drop();
	};
}
