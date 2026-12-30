import { useEffect, useState } from 'react';

const DARK = '(prefers-color-scheme: dark)';

/** The device's own theme, for the pages that have no drawing to ask: the window that sends, and the phone's screen. */
export function useSystemDark(): boolean {
	const [dark, setDark] = useState(() => window.matchMedia(DARK).matches);
	useEffect(() => {
		const media = window.matchMedia(DARK), read = () => setDark(media.matches);
		media.addEventListener('change', read);
		return () => media.removeEventListener('change', read);
	}, []);
	return dark;
}
