// What the loose pieces of the bar have in common: the presses, the name under the pointer, coming back when the hand goes for them
// after a stroke, and the sheet that grows out of some of them.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { hideCinemaHint } from '../../../../hooks/useCinemaHint';
import { listen, type Control } from '../press';
import { hideTip, nameOnHover, tipBeside, type Side, type Tip } from '../tip';
import { addZone, removeZone } from '../zones';

/** `dial`: instead of a button, something that is also dragged (gesture.ts). */
export type Key = { tip: Tip; act?: () => void; dial?: Control };
/** How near a piece the hand is already going for it (px). */
const NEAR = 8;

/** `keys`: what each [data-key] of the piece is called and does. Whatever is inside a [data-own] is the browser's. */
export function usePiece(root: RefObject<HTMLElement>, side: Side, keys: Record<string, Key>) {
	const latest = useRef(keys);
	latest.current = keys;
	useEffect(() => {
		const el = root.current!, keyOf = (target: Element) => target.closest<HTMLElement>('[data-key]');
		// Taken here, the click of what opens the file picker would not reach it ([data-native], press.ts).
		const find = (target: Element): Control | null => { if (target.closest('[data-native]')) return null; const key = latest.current[keyOf(target)?.dataset.key ?? '']; return key?.dial ?? { tap: key?.act }; };
		const say = (target: Element) => {
			const key = keyOf(target), tip = latest.current[key?.dataset.key ?? '']?.tip;
			// What is written out says its name already, and a panel that is open is not covered.
			if (key && tip && el.dataset.open === undefined && !key.matches('.nu-item, [aria-expanded=true]')) tipBeside(side, key.getBoundingClientRect(), tip);
		};
		// Where it is, measured when it changes and not at every move of the pointer.
		let box = el.getBoundingClientRect();
		const measure = () => { box = el.getBoundingClientRect(); };
		const sizes = new ResizeObserver(measure);
		sizes.observe(el);
		window.addEventListener('resize', measure);
		const zone = addZone(el, (x, y) => x > box.left - NEAR && x < box.right + NEAR && y > box.top - NEAR && y < box.bottom + NEAR, () => {});
		const parts = [...el.querySelectorAll<HTMLElement>('[data-part]')];
		const off = parts.flatMap(part => [listen(part, find), nameOnHover(part, say)]);
		return () => { sizes.disconnect(); window.removeEventListener('resize', measure); removeZone(zone); off.forEach(stop => stop()); hideTip(); };
	}, [root, side]);
}

/** The sheet of a piece: open from its button until a press anywhere else, Escape, or whatever closes it. `button`: its [data-key]. */
export function useSheet(root: RefObject<HTMLElement>, button: string) {
	const [isOpen, setOpen] = useState(false);
	const sheet = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!isOpen) return;
		hideTip();
		hideCinemaHint();
		const opener = root.current!.querySelector<HTMLElement>(`[data-key=${button}]`)!;
		// Opened with the keyboard, it goes on in it.
		if (opener.matches(':focus-visible')) sheet.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
		// It only hears: the contact is still whoever's it was, and if it is a stroke, it is not made to wait (zones.ts).
		const press = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) window.setTimeout(setOpen, 0, false); };
		const key = (e: KeyboardEvent) => {
			// The first one, while something is typed, is of what is typed.
			if (e.key !== 'Escape' || (e.target as Element).closest?.('[data-own]')) return;
			e.stopPropagation();
			if (sheet.current?.contains(document.activeElement)) opener.focus();
			setOpen(false);
		};
		window.addEventListener('pointerdown', press, { capture: true, passive: true });
		window.addEventListener('keydown', key, { capture: true });
		const el = sheet.current;
		// What it would cut in half steps aside (frames.css).
		document.documentElement.dataset.sheet = button;
		return () => {
			if (document.documentElement.dataset.sheet === button) delete document.documentElement.dataset.sheet;
			// Not every browser takes the focus from what is no longer seen, and with it stays the keyboard of an iPad.
			if (el?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
			window.removeEventListener('pointerdown', press, { capture: true });
			window.removeEventListener('keydown', key, { capture: true });
		};
	}, [isOpen, root, button]);

	// How large the piece grows is what the sheet takes, whatever it holds now.
	useLayoutEffect(() => {
		const el = sheet.current!, put = () => {
			root.current!.style.setProperty('--nu-w', `${el.offsetWidth}px`);
			root.current!.style.setProperty('--nu-h', `${el.offsetHeight}px`);
		};
		put();
		const sizes = new ResizeObserver(put);
		sizes.observe(el);
		return () => sizes.disconnect();
	}, [root]);

	return { isOpen, sheet, close: () => setOpen(false), toggle: () => setOpen(is => !is) };
}
