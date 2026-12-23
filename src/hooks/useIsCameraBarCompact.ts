import { useState, useEffect } from 'react';

// 1340: with the 12th preset («Plana») and the «Espacio» button the one-row bar is 1066 px plus the framing pill
// (≤ 240): 1316 px, and it keeps the screen's edge margin on both sides. At 1100 it overflowed both edges at 1180×820
// (iPad landscape), with any preset; at 1300, before «Espacio», it was 1284 px.
const COMPACT_QUERY = '(max-width: 1340px)';

/**
 * True when the CINEMA camera bar stacks in two rows. Single source for the bar itself and for the
 * panels that size themselves above it (utils/panelLayout.ts).
 */
export function useIsCameraBarCompact(): boolean {
	const [isCompact, setIsCompact] = useState<boolean>(() => window.matchMedia(COMPACT_QUERY).matches);

	useEffect(() => {
		const mq = window.matchMedia(COMPACT_QUERY);
		const handler = (e: MediaQueryListEvent | MediaQueryList) => setIsCompact(e.matches);
		handler(mq);
		mq.addEventListener('change', handler);
		return () => mq.removeEventListener('change', handler);
	}, []);

	return isCompact;
}
