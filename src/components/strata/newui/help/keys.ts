// The help and the keyboard: what is on top of it has the keys first, and what it leaves out of reach for a finger is out of reach for a key too.
import type { RefObject } from 'react';

/** A window came out over the help: its keys are its own. */
export const isUnderAWindow = (card: HTMLElement | null) => [...document.querySelectorAll('[role=dialog], [role=alertdialog], [aria-modal=true]')].some(el => el !== card && !card?.contains(el));

/** Enter and the space bar press a button that has the focus, also one that is dimmed or under the map, where a finger cannot (help.css). The clicks
 *  the help itself makes to open its panels go through. */
export function watchKeyPresses(card: RefObject<HTMLElement>, inMap: boolean): () => void {
	const hear = (e: MouseEvent) => {
		const at = e.target as Element;
		if (!e.isTrusted || e.detail !== 0 || card.current?.contains(at) || isUnderAWindow(card.current)) return;
		if (inMap || getComputedStyle(at).pointerEvents === 'none') { e.preventDefault(); e.stopImmediatePropagation(); }
	};
	window.addEventListener('click', hear, { capture: true });
	return () => window.removeEventListener('click', hear, { capture: true });
}
