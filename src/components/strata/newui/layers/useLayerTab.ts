// When the options of the chosen layer are open: from pressing it again until a press anywhere else, Escape, or whatever closes them.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Zone } from '../zones';

/** Never the one that deletes. */
const focusFirst = () => document.querySelector<HTMLElement>('.nu-tab > u ~ .nu-key:not(:disabled)')?.focus();

export function useLayerTab(root: RefObject<HTMLElement>, layers: { zone: Zone }, wide: boolean) {
	const [asked, setAsked] = useState(false);
	const isOpen = asked && !wide, back = useRef(false);

	useEffect(() => {
		if (!isOpen) return;
		// It only hears: the contact is still whoever's it was, and if it is a stroke, it is not made to wait (zones.ts).
		const press = (e: PointerEvent) => {
			if (root.current?.contains(e.target as Node)) return;
			layers.zone.kept = false;
			window.setTimeout(setAsked, 0, false);
		};
		const key = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			e.stopPropagation();
			if (document.activeElement?.closest('.nu-tab')) root.current?.querySelector<HTMLElement>('.nu-sheet[aria-pressed=true]')?.focus();
			setAsked(false);
		};
		window.addEventListener('pointerdown', press, { capture: true, passive: true });
		window.addEventListener('keydown', key, { capture: true });
		return () => {
			window.removeEventListener('pointerdown', press, { capture: true });
			window.removeEventListener('keydown', key, { capture: true });
		};
	}, [isOpen, layers, root]);

	// Opened with the keyboard, it goes on in them. After the one that puts them in view (Layers.tsx), hence not in the layout.
	useEffect(() => { if (isOpen && document.activeElement?.matches('.nu-sheet:focus-visible')) focusFirst(); }, [isOpen]);
	// Used with the keyboard, and gone with them: it goes on in the strip, and not nowhere.
	useEffect(() => { if (isOpen || !back.current) return; back.current = false; root.current?.querySelector<HTMLElement>('.nu-sheet[aria-pressed=true]')?.focus(); }, [isOpen, root]);
	// The one just used may have been left with nothing to do: the first layer cannot go any lower.
	useLayoutEffect(() => { if (isOpen && document.activeElement?.matches('.nu-tab :disabled')) focusFirst(); });

	/** From one of them that leaves nothing else to do with the layer. */
	const leave = () => { back.current = isOpen && !!document.activeElement?.matches('.nu-tab :focus-visible'); setAsked(false); };
	return { isOpen, close: () => setAsked(false), leave, toggle: () => setAsked(is => !is) };
}
