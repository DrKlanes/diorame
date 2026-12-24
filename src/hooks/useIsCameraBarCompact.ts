import { useState, useEffect } from 'react';

// 1340: the one-row bar is ~1040 px, centred, and the view pill (bottom left, ~120 px with its margin) needs its room
// beside it on BOTH sides to stay centred: ~1300 px. At 1100 it overflowed both edges at 1180×820 (iPad landscape).
const COMPACT_QUERY = '(max-width: 1340px)';
// 1010: under it the presets row (~741 px, centred) leaves no room beside it for the view pill, which goes up a row.
const NARROW_QUERY = '(max-width: 1010px)';

/**
 * True when the CINEMA camera bar stacks in two rows. Single source for the bar itself and for the
 * panels that size themselves above it (utils/panelLayout.ts).
 */
export function useIsCameraBarCompact(): boolean {
	return useMatches(COMPACT_QUERY);
}

/** True when CINEMA's view pill does not fit beside the presets row and sits a row higher (utils/panelLayout.ts). */
export function useIsCameraBarNarrow(): boolean {
	return useMatches(NARROW_QUERY);
}

export function useMatches(query: string): boolean {
	const [matches, setMatches] = useState<boolean>(() => window.matchMedia(query).matches);

	useEffect(() => {
		const mq = window.matchMedia(query);
		const handler = (e: MediaQueryListEvent | MediaQueryList) => setMatches(e.matches);
		handler(mq);
		mq.addEventListener('change', handler);
		return () => mq.removeEventListener('change', handler);
	}, [query]);

	return matches;
}
