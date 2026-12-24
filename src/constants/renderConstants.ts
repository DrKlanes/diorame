/** Number of floating particles in cinematic mode */
export const PARTICLE_COUNT = 700;

/** Minimum touch-pointer points required to register a stroke (palm rejection) */
export const MIN_TOUCH_STROKE_POINTS = 2;

/** Base density multiplier for exponential fog calculation */
export const FOG_DENSITY_FACTOR = 0.0004;

/** Base frequency (Hz) for the handheld sway component (body/breathing movement) */
export const HANDHELD_SWAY_FREQ = 1.5;

/** Base frequency (Hz) for the handheld tremor component (muscle tension) */
export const HANDHELD_TREMOR_FREQ = 8.0;

/** Max time (ms) between two clicks to be considered a double-click */
export const DOUBLE_CLICK_DELAY = 300;

/**
 * Max distance (screen px) between the two clicks of a double-click. Without it,
 * only the delay was checked, so two taps 300ms apart in opposite corners counted
 * as one double-click and the camera framed the SECOND one — a stray finger on an
 * iPad was enough. Generous on purpose: a deliberate double-tap with a finger
 * scatters far more than a mouse double-click, and being strict here would cost a
 * gesture that the user did mean.
 */
export const DOUBLE_CLICK_MAX_DISTANCE = 40;

/**
 * How far (screen px) a pointer travels before it drags; less than this is still a tap. A finger and a Pencil never
 * land and lift on the same pixel, a mouse nearly does. CINEMA's framing and the layers of «Espacio».
 */
export const DRAG_SLOP = { mouse: 4, touch: 10 };

/** Minimum ms between render frames while drawing (~120 fps cap) */
export const RENDER_THROTTLE_MS = 8;

/**
 * Focal length used for the 2D drawing-mode projection (gizmo, layer
 * scale calc, etc.). Higher value = flatter perspective. One layer
 * (150 z) apart: F / (F + 150) ≈ −1.5 % at 10000; until
 * then 5000 (≈ −3 %, the value first hardcoded in StrataCanvas).
 * CINEMA does not use it (its focal length is state.focalLength).
 */
export const DRAW_FOCAL_LENGTH = 10000;

/** Near clipping plane distance — layers closer than this are invisible */
export const NEAR_CLIP = 50;
