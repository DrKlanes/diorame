// One layer of a drawing painted alone into a bitmap of its own, by the app's renderer: the DRAW PNG's (drawSnapshot.ts,
// transparent background) with every other layer hidden, «Capas (ZIP)»'s route. Shared by the diorama viewer
// (bakeLayers.ts) and the table (table/bakeTable.ts).
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';
import { createDrawSnapshotSession } from '../canvas/drawSnapshot';
import type { AppState, Shape } from '../../../types/strataTypes';

export const layerIndexOf = (z: number) => Math.round(Math.abs(z / BASE_DEPTH_STEP));

/** `others`: the indices of the layers to hide. `at`: the region, in drawing units; `W` × `H`: the bitmap it fills. */
export function layerCanvas(from: { state: AppState; shapesByZ: Map<number, Shape[]>; sortedZs: number[] }, z: number, others: readonly number[], at: { x: number; y: number; w: number }, W: number, H: number): HTMLCanvasElement {
	const { state, shapesByZ, sortedZs } = from;
	// DRAW's projection with the camera at 0 shrinks this layer by k (transformPoint.ts): the region is given in those
	// coordinates, and renderScale S brings it to W pixels — the same arithmetic as renderDior.
	const k = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + z);
	const S = W / (at.w * k);
	const w = (W + 0.5) / S, h = (H + 0.5) / S;
	const session = createDrawSnapshotSession({
		state: {
			...state,
			hiddenLayers: [...new Set([...state.hiddenLayers, ...others])],
			drawingPan: { x: -w / 2 - at.x * k, y: -h / 2 - at.y * k },
		},
		shapesByZ, sortedZs,
		camera: { x: 0, y: 0, z: 0, rotation: 0 },
		w, h,
		paperImg: null, risoGrain: null, grungeImg: null, particles: [], noiseCanvas: null, shapePattern: null,
		getActiveZ: (layerIndex: number) => layerIndex * -BASE_DEPTH_STEP,
	}, S, 'transparent');
	const canvas = document.createElement('canvas');
	canvas.width = W; canvas.height = H;
	canvas.getContext('2d')!.drawImage(session.render(), 0, 0);
	session.release();
	return canvas;
}
