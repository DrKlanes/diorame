import { isAppleTouchWebKit } from './appleTouch';

/** Worked with the finger: no mouse, no trackpad. */
export const TOUCH_FIRST = '(hover: none) and (pointer: coarse)';

/** An iPad, Android, or whatever is touch-first. A computer with a touch screen or a pen display is a computer. */
export const isTablet = (): boolean => isAppleTouchWebKit() || (typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent))
	|| (typeof window !== 'undefined' && window.matchMedia(TOUCH_FIRST).matches);
