import { useEffect, useState } from 'react';
import { NEW_INTERFACE } from '../utils/newInterface';
import { useMatches } from './useIsCameraBarCompact';

// How much room the top bar has. Measured: the bar needs 960 px with everything written out (DRAW, a touch
// device with the «Diorama» button). 'narrow' (upright tablets, 801–960 px): the project name shrinks and «Diorama» is
// an icon. 'tight' (≤ 800 px, small tablets upright): Draw and Cinema are icons too.
export type TopBarRoom = 'wide' | 'narrow' | 'tight';
const NARROW = '(max-width: 960px)', TIGHT = '(max-width: 800px)';
const read = (): TopBarRoom => window.matchMedia(TIGHT).matches ? 'tight' : window.matchMedia(NARROW).matches ? 'narrow' : 'wide';

export function useTopBarRoom(): TopBarRoom {
	const [room, setRoom] = useState<TopBarRoom>(read);
	useEffect(() => {
		const queries = [window.matchMedia(NARROW), window.matchMedia(TIGHT)];
		const handler = () => setRoom(read());
		handler();
		queries.forEach(q => q.addEventListener('change', handler));
		return () => queries.forEach(q => q.removeEventListener('change', handler));
	}, []);
	return room;
}

// 1360: with the animation controls written after the mode switch the bar needs 1350 px (DRAW).
const STACKED = '(max-width: 1360px)';

/** True when the animation controls go in a second row, under the bar, as CINEMA's camera bar does at the bottom. In the new
 *  interface it always is (newui/bar/FramesBar.tsx). */
export function useIsAnimationBarStacked(): boolean {
	return useMatches(STACKED) || NEW_INTERFACE;
}
