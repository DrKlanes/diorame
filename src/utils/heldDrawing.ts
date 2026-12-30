// The help (components/strata/newui/help/) is tried on the drawing itself. While that lasts, the drawing from before is kept here: it is what the
// autosave and the closing of the page write, nothing is saved, exported nor opened, and a file from outside closes the help first.
// Outside React: the help is not on screen while the interface is hidden, and the drawing is still to be given back.
import type { AppState } from '../types/strataTypes';

let held: AppState | null = null;
let close: (() => void) | null = null;

/** What is on the canvas is the help's, and not the user's drawing. */
export const isDrawingHeld = (): boolean => held !== null;
/** The drawing that is written: the one from before the help, or, without it, the one there is now. */
export const drawingToKeep = (now: AppState): AppState => held ?? now;

/** The help is on. `how`: puts it away and gives the drawing back. */
export function helpOpened(how: () => void): void { close = how; }
export function holdDrawing(before: AppState): void { held ??= before; }
export const heldDrawing = (): AppState | null => held;
/** Once the drawing is back. */
export function letGo(): void { held = null; close = null; }

/** Something from outside is coming in: the help goes first, and with it everything that was tried. */
export function closeHelp(): void { close?.(); }
