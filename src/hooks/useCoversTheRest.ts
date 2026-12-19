import { useEffect, type RefObject } from 'react';

/**
 * A screen laid over the app (v3.31.60, the diorama viewer): while it is up, its siblings are `inert` — Tab and a screen
 * reader stay in it instead of walking the controls underneath. Closed with the keyboard, the focus goes back to what
 * opened it; closed with a pointer, it stays where the person put it. What already was inert is left alone. With no
 * siblings (the viewer's own page) it does nothing.
 */
export function useCoversTheRest(ref: RefObject<HTMLElement | null>): void {
	useEffect(() => {
		const me = ref.current, opener = document.activeElement;
		if (!me?.parentElement) return;
		const rest = [...me.parentElement.children].filter(el => el !== me && !el.hasAttribute('inert'));
		let byKey = false;
		const key = () => { byKey = true; }, pointer = () => { byKey = false; };
		window.addEventListener('keydown', key, true);
		window.addEventListener('pointerdown', pointer, true);
		rest.forEach(el => el.setAttribute('inert', ''));
		// The next Tab starts in here, not at the top of the page.
		if (rest.length > 0) me.focus({ preventScroll: true });
		return () => {
			window.removeEventListener('keydown', key, true);
			window.removeEventListener('pointerdown', pointer, true);
			rest.forEach(el => el.removeAttribute('inert'));
			if (byKey && rest.length > 0 && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
		};
	}, [ref]);
}
