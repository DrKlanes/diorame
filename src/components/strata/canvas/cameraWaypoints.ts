import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { depthPositions, depthZ } from '../../../utils/layerDepth';
import type { AppState, Waypoint } from '../../../types/strataTypes';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';

/**
 * The stops of Narrativa's camera, back to front: the centre of what each layer holds, as the average of every point of its
 * shapes (cheap: no getImageData), and its radius, half the larger side of their box, for the zoom each layer gets.
 * Erasers only subtract, so they anchor nothing; pinned (locked3D) layers are drawn fixed and hidden ones not
 * at all: the tour skips both. z lives in CINEMA's space, at the layer's depth position («Espacio»): moving a layer moves its stop.
 */
export function cameraWaypoints(state: AppState): Waypoint[] {
	const positions = depthPositions(state);
	const layers = new Map<number, { sx: number; sy: number; n: number; minX: number; maxX: number; minY: number; maxY: number }>();
	for (const s of state.shapes) {
		const layerIndex = Math.round(-s.zIndex / BASE_DEPTH_STEP);
		if (s.isEraser || state.locked3DLayers.includes(layerIndex) || state.hiddenLayers.includes(layerIndex)) continue;
		let l = layers.get(layerIndex);
		if (!l) { l = { sx: 0, sy: 0, n: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }; layers.set(layerIndex, l); }
		for (const p of s.points) {
			l.sx += p.x; l.sy += p.y; l.n++;
			if (p.x < l.minX) l.minX = p.x;
			if (p.x > l.maxX) l.maxX = p.x;
			if (p.y < l.minY) l.minY = p.y;
			if (p.y > l.maxY) l.maxY = p.y;
		}
	}
	const stops: Waypoint[] = [];
	layers.forEach((l, layerIndex) => {
		if (l.n === 0) return;
		stops.push({
			x: l.sx / l.n,
			y: l.sy / l.n,
			z: depthZ(positions, layerIndex * -BASE_DEPTH_STEP) * CINEMATIC_DEPTH_MULTIPLIER,
			layerIndex,
			radius: Math.max(l.maxX - l.minX, l.maxY - l.minY) / 2,
		});
	});
	return stops.sort((a, b) => a.layerIndex - b.layerIndex);
}
