import { useEffect, useState } from 'react';

// How much room the top bar has (v3.31.26). Measured: the bar needs 960 px with everything written out (DRAW, a touch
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
