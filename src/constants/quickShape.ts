// QuickShape (v3.26.110, docs/quickshape-investigacion.md): hold the stroke still at its end and it becomes a
// straight line, a rectangle or an ellipse, adjustable while still held. Knobs to calibrate by eye — not final values.

/** How long the pointer has to stay still before the stroke is recognized (ms). */
export const QUICKSHAPE_PAUSE_MS = 500;
/** "Still" = the pointer stays within this radius of where it stopped (CSS px of the screen). */
export const QUICKSHAPE_STILL_RADIUS_PX = 6;
/** Smallest stroke recognized: the larger side of its box, in CSS px of the screen (a line: its length). */
export const QUICKSHAPE_MIN_SIZE_PX = 40;

/** Straightening, at the snap and as the magnet while adjusting: a line within this many degrees of 0°/45°/90° is laid on it. */
export const QUICKSHAPE_LINE_STRAIGHTEN_DEG = 4;
/** Straightening: a rectangle (and an ellipse) within this many degrees of 0°/90° is laid square. */
export const QUICKSHAPE_RECT_STRAIGHTEN_DEG = 7;
export const QUICKSHAPE_ELLIPSE_STRAIGHTEN_DEG = 7;
/** Perfect: a rectangle whose sides differ by at most this fraction becomes a square. */
export const QUICKSHAPE_SQUARE_TOLERANCE = 0.06;
/** Perfect: an ellipse whose axes differ by at most this fraction becomes a circle. */
export const QUICKSHAPE_CIRCLE_TOLERANCE = 0.08;

/** Perfect form (Shift held, or the «Forma perfecta» switch, v3.26.111): a line is laid on a multiple of this angle. */
export const QUICKSHAPE_PERFECT_LINE_STEP_DEG = 15;

/** The «Formas al mantener» switch: a UI preference of this browser, never in the .dior nor in the history. */
export const QUICKSHAPE_STORAGE_KEY = 'diorame-quickshape-enabled';

/** On unless this browser turned it off. Never throws (private mode, blocked storage, Node). */
export const readQuickShapeEnabled = (): boolean => {
	try { return typeof window === 'undefined' || window.localStorage?.getItem(QUICKSHAPE_STORAGE_KEY) !== 'false'; }
	catch (_) { return true; }
};

export const writeQuickShapeEnabled = (on: boolean): void => {
	try { window.localStorage.setItem(QUICKSHAPE_STORAGE_KEY, String(on)); } catch (_) { /* not remembered this time */ }
};

/** The «Forma perfecta» switch (v3.26.111): every recognized shape comes out perfect, as with Shift held. Off by default. */
export const QUICKSHAPE_PERFECT_STORAGE_KEY = 'diorame-quickshape-perfect';

export const readQuickShapePerfect = (): boolean => {
	try { return typeof window !== 'undefined' && window.localStorage?.getItem(QUICKSHAPE_PERFECT_STORAGE_KEY) === 'true'; }
	catch (_) { return false; }
};

export const writeQuickShapePerfect = (on: boolean): void => {
	try { window.localStorage.setItem(QUICKSHAPE_PERFECT_STORAGE_KEY, String(on)); } catch (_) { /* not remembered this time */ }
};
