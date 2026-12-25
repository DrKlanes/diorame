// The references frozen before utils/closedSmoothing.ts (25 Dec 2026, asked for by Moisés) hold smoothed blobs with the peak
// their seam had. They are not generated again: this puts the closed outline in the place of the open one, and only there. The
// open one is still the eraser's, so it is asked to the code itself, and a reference that held anything else is left to fail.
import type { Point } from '../../src/types/strataTypes';
import { buildStrokeShapes, type CommitStrokeState } from '../../src/components/strata/canvas/commitStroke';
import { smoothOutline } from '../../src/utils/closedSmoothing';

type P = { x: number; y: number };
const mirror = (points: P[]) => points.map(p => ({ ...p, x: -p.x }));
const plain = (points: P[]) => JSON.stringify(points);

/** `drawn`: the samples of every blob the reference may hold, at zoom 1. */
export function withBlobSeams<T>(pinned: T, drawn: Point[][]): T {
	const closed = new Map<string, P[]>();
	const state = { tool: 'eraser', blobSmoothing: true, currentBrushThickness: 20, brushMode: 'tapered', drawingZoom: 1, palette: [], currentColorIndex: 0, isDrawInside: false, isDrawBehind: false, isSymmetryEnabled: false } satisfies CommitStrokeState;
	for (const samples of drawn.filter(points => points.length >= 4)) {
		const open = buildStrokeShapes(samples, state, 0).shapeOriginal.points, round = smoothOutline(samples, 1);
		closed.set(plain(open), round).set(plain(mirror(open)), mirror(round));
	}
	const put = (v: unknown): unknown => {
		if (Array.isArray(v)) return closed.has(plain(v)) ? JSON.parse(plain(closed.get(plain(v))!)) : v.map(put);
		return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, value]) => [k, put(value)])) : v;
	};
	return put(pinned) as T;
}
