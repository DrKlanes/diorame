import { useEffect } from 'react';

/** Delay after mount before asking for an idle slot: the first load (textures, welcome video, example scene) goes first. */
const AFTER_MS = 8000;

/**
 * v3.29.3: compiles Fotocopia's marker programs in the background a few seconds after the app loads (desktop only), so the first
 * switch to Fotocopia does not wait ~5.7 s for them. The module is a small dynamic chunk (the shader sources): see prewarmMarker.ts.
 */
export function useMarkerPrewarm(): void {
	useEffect(() => {
		let idle = 0;
		const timer = window.setTimeout(() => {
			const go = () => { void import('../components/strata/canvas/superRiso/prewarmMarker').then(m => m.prewarmMarkerAtIdle()).catch(() => {}); };
			if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(go, { timeout: 4000 }); else go();
		}, AFTER_MS);
		return () => { window.clearTimeout(timer); if (idle && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle); };
	}, []);
}
