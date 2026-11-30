import { useSyncExternalStore } from 'react';

// prefers-reduced-motion, live (the user can change it with the page open). Inline styles cannot hold a media query.
const query = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function') ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

function subscribe(cb: () => void): () => void {
	const q = query();
	q?.addEventListener('change', cb);
	return () => { q?.removeEventListener('change', cb); };
}

export function useReducedMotion(): boolean {
	return useSyncExternalStore(subscribe, () => !!query()?.matches, () => false);
}
