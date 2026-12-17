// Which shapes of a file can be drawn. Pure, no imports: LOAD_PROJECT (state/loadProject.ts) and the load worker
// (utils/diorLoadCore.ts) count with the same rule. Lived in state/loadProject.ts until v3.27.4.

// Far past anything that can be drawn (a canvas paints in float32): a coordinate beyond this is damage (v3.31.50).
const FAR = 1e7;
const isCoordinate = (v: unknown): boolean => typeof v === 'number' && Math.abs(v) <= FAR;
const isPoint = (p: any): boolean => !!p && typeof p === 'object' && isCoordinate(p.x) && isCoordinate(p.y);
export const isPointList = (v: unknown): boolean => Array.isArray(v) && v.every(isPoint);

/**
 * The shapes of a file that can be drawn (v3.26.20): an object with at least one point, every point
 * with finite x and y (no further than FAR), and a finite zIndex. Anything else used to go into the state as it came: a null
 * threw inside LOAD_PROJECT itself, and a shape without points on the first move, transform or flip of
 * its layer. One damaged shape must not take the drawing with it, so it is left out and the rest opens.
 * Exported for the "N shapes loaded" toast (useSaveLoad), which counts what was actually loaded.
 */
export const readableShapes = (raw: unknown): unknown[] => (Array.isArray(raw)
	? raw.filter((s: any) => !!s && typeof s === 'object' && isPointList(s.points) && s.points.length > 0 && Number.isFinite(s.zIndex))
	: []);
