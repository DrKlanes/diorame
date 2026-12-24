// QuickShape (docs/quickshape-investigacion.md): hold the stroke still at its end and it becomes a
// straight line, a rectangle or an ellipse, adjustable while still held. Knobs to calibrate by eye — not final values.

/** How long the pointer has to stay still before the stroke is recognized (ms). */
export const QUICKSHAPE_PAUSE_MS = 500;
/** "Still" = the pointer stays within this radius of where it stopped (CSS px of the screen). */
export const QUICKSHAPE_STILL_RADIUS_PX = 6;
/**
 * A one-finger tap this soon after releasing a snapped shape makes it perfect: on iPad, WebKit delivers no
 * finger while the Pencil touches the screen, so the finger comes after the release. Measured release → tap's lift.
 */
export const QUICKSHAPE_TAP_PERFECT_MS = 1500;
/** Smallest stroke recognized: the larger side of its box, in CSS px of the screen (a line: its length). */
export const QUICKSHAPE_MIN_SIZE_PX = 40;

/** Straightening, at the snap only (the adjustment is free): a line within this many degrees of 0°/45°/90° is laid on it. */
export const QUICKSHAPE_LINE_STRAIGHTEN_DEG = 4;
/** Straightening: a rectangle (and an ellipse) within this many degrees of 0°/90° is laid square. */
export const QUICKSHAPE_RECT_STRAIGHTEN_DEG = 7;
export const QUICKSHAPE_ELLIPSE_STRAIGHTEN_DEG = 7;
/** Perfect: a rectangle whose sides differ by at most this fraction becomes a square. */
export const QUICKSHAPE_SQUARE_TOLERANCE = 0.06;
/** Perfect: an ellipse whose axes differ by at most this fraction becomes a circle. */
export const QUICKSHAPE_CIRCLE_TOLERANCE = 0.08;

// Blob and the eraser close every stroke with the chord end → start. These apply only when that chord is all that closes
// it (the ends are neither near each other nor overshot): a «U» held still is a rectangle.
/** The chord is a rectangle's fourth side only if parallel to the opposite side within this angle… */
export const QUICKSHAPE_BLOB_SIDE_PARALLEL_DEG = 10;
/** …its length within this fraction of the opposite side's… */
export const QUICKSHAPE_BLOB_SIDE_LENGTH_TOLERANCE = 0.2;
/** …and square to each of the two sides next to it within this angle. */
export const QUICKSHAPE_BLOB_SIDE_SQUARE_DEG = 15;
/** An ellipse only if the chord is at most this fraction of the closed outline (stroke + chord). */
export const QUICKSHAPE_BLOB_ELLIPSE_MAX_CHORD = 0.25;

/**
 * The eraser reads a shape only from an outline drawn once: each turn around adds its area again, so this is how many
 * turns it takes before the stroke is someone rubbing in circles. The overshoot past the start fits under it.
 */
export const QUICKSHAPE_SINGLE_LOOP_MAX_TURNS = 1.35;

/** Perfect form (Shift held, or the «Forma perfecta» switch): a line is laid on a multiple of this angle. */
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

/** The «Forma perfecta» switch: every recognized shape comes out perfect, as with Shift held. Off by default. */
export const QUICKSHAPE_PERFECT_STORAGE_KEY = 'diorame-quickshape-perfect';

export const readQuickShapePerfect = (): boolean => {
	try { return typeof window !== 'undefined' && window.localStorage?.getItem(QUICKSHAPE_PERFECT_STORAGE_KEY) === 'true'; }
	catch (_) { return false; }
};

export const writeQuickShapePerfect = (on: boolean): void => {
	try { window.localStorage.setItem(QUICKSHAPE_PERFECT_STORAGE_KEY, String(on)); } catch (_) { /* not remembered this time */ }
};
