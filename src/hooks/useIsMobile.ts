import { useState, useEffect } from 'react';

const BREAKPOINT = 768;
const PHONE_SHORT_SIDE = 600;
const NARROW = `(max-width: ${BREAKPOINT - 1}px)`;
export const TOUCH_FIRST = '(hover: none) and (pointer: coarse)';

/**
 * A phone, in either orientation (v3.31.6): a touch-first device whose SCREEN's short side is under 600 CSS px. Phones
 * reach ~480; the smallest tablets start at 600 (8" Android) and 744 (iPad mini), so no tablet falls here. The screen,
 * not the window: a small tablet on its side loses height to the browser's bars, and a short desktop window is no phone.
 */
export const isPhoneScreen = (touchFirst: boolean, screenW: number, screenH: number): boolean =>
	touchFirst && Math.min(screenW, screenH) < PHONE_SHORT_SIDE;

/** This device is a phone, whatever the width of the window. */
export const isPhone = (): boolean => isPhoneScreen(window.matchMedia(TOUCH_FIRST).matches, window.screen.width, window.screen.height);

const isMobileNow = (): boolean => typeof window !== 'undefined' && (window.matchMedia(NARROW).matches || isPhone());

/**
 * Returns true when the editor does not fit: a viewport narrower than 768px, or a phone held sideways.
 * Uses matchMedia for efficient resize detection (fires only at the breakpoint, not on every resize event). SSR-safe.
 */
export function useIsMobile(): boolean {
	const [isMobile, setIsMobile] = useState<boolean>(isMobileNow);

	useEffect(() => {
		const mql = window.matchMedia(NARROW);
		const onChange = () => setIsMobile(isMobileNow());
		mql.addEventListener('change', onChange);
		// Sync once immediately in case mount state drifted
		onChange();
		return () => mql.removeEventListener('change', onChange);
	}, []);

	return isMobile;
}
