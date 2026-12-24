// «Espacio»: where each layer stands in depth. A layer's zIndex stays its identity and its order (index × −150);
// its POSITION is a number from 0 (back of the panel's list, the far end) to 9, with decimals, and by default its own
// index. `positions` is null while no layer has been moved: every function here then answers exactly as the app did
// before positions existed. Whoever needs a distance asks depthZ / positionOf, never index × BASE_DEPTH_STEP.
// Only CINEMA's 3D (and what is made from it: exports, the diorama, the table) reads positions: DRAW and «Plana»'s
// geometry do not, nor an animation played flat. Contract and decisions: docs/espacio.md.
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { isFlatView } from './flatView';
import type { AppState } from '../types/strataTypes';

export type LayerPositions = readonly number[] | null;

/** The smallest gap two neighbours keep: layers never cross (their order is changed in the layer panel). */
export const MIN_LAYER_GAP = 0.1;
export const MAX_LAYER_POSITION = MAX_LAYERS - 1;

const round3 = (v: number): number => Math.round(v * 1000) / 1000;

/** The position of a layer index, also a fractional one (a point of interest, a focus pull between two layers):
 *  interpolated between its two layers, and one step per index beyond the ends. */
export function positionOf(positions: LayerPositions, index: number): number {
	if (!positions || positions.length === 0) return index;
	const last = positions.length - 1;
	if (index <= 0) return positions[0] + index;
	if (index >= last) return positions[last] + (index - last);
	const i = Math.floor(index), f = index - i;
	return f === 0 ? positions[i] : positions[i] + (positions[i + 1] - positions[i]) * f;
}

/** The layer index (fractional) that stands at a position: the inverse of positionOf. */
export function indexAtPosition(positions: LayerPositions, position: number): number {
	if (!positions || positions.length === 0) return position;
	const last = positions.length - 1;
	if (position <= positions[0]) return position - positions[0];
	if (position >= positions[last]) return last + (position - positions[last]);
	let i = 0;
	while (i < last - 1 && positions[i + 1] <= position) i++;
	return i + (position - positions[i]) / (positions[i + 1] - positions[i]);
}

/** The index of the layer a zIndex belongs to. */
export const layerIndexOf = (z: number): number => Math.round(Math.abs(z / BASE_DEPTH_STEP));

/** A depth in layer space (index × −BASE_DEPTH_STEP, the unit of zIndex and of the point of interest) as the depth
 *  its position gives it, in the same unit. Without moved layers it is the same number, untouched. */
export function depthZ(positions: LayerPositions, z: number): number {
	if (!positions) return z;
	return positionOf(positions, z / -BASE_DEPTH_STEP) * -BASE_DEPTH_STEP;
}

/** How many steps deep the scene is, for the cameras that travel through it: the last position plus one (the number
 *  of layers while none is moved). Its middle is (depthSpan − 1) / 2. */
export function depthSpan(positions: LayerPositions, totalLayers: number): number {
	return positions && positions.length > 0 ? positions[positions.length - 1] + 1 : totalLayers;
}

export type DepthView = Pick<AppState, 'mode' | 'cinematicType' | 'isAnimationMode' | 'isAnimationFlatZ'>;

/** Whether the frames of an animation have no depth to stand in: with «Animación plana» on, and always in «Plana»,
 *  whose fog and DoF treat every frame alike so that they do not flicker on playback (renderLayerBody.ts). */
export const isAnimationFlat = (state: DepthView): boolean =>
	state.isAnimationMode && (state.isAnimationFlatZ || isFlatView(state));

/** The positions the 3D view reads. In animation mode each frame stands at its own, unless the animation is flat. */
export function depthPositions(state: DepthView & { layerPositions: LayerPositions }): LayerPositions {
	return isAnimationFlat(state) ? null : state.layerPositions;
}

/** The positions as a list, one per layer. */
export function positionList(positions: LayerPositions, totalLayers: number): number[] {
	return Array.from({ length: totalLayers }, (_, i) => (positions && i < positions.length ? positions[i] : positionOf(positions, i)));
}

/** Null when every layer stands on its own index: the state and the file say nothing then. */
function normalized(list: readonly number[]): LayerPositions {
	const out = list.map(round3);
	return out.every((p, i) => p === i) ? null : out;
}

/** Makes room: every layer at least MIN_LAYER_GAP in front of the one behind it, pushing forward; if that runs past
 *  the front end, the last one stays on it and the ones behind step back just enough. */
function fitted(list: readonly number[]): number[] {
	const out = list.slice();
	if (out.length === 0) return out;
	out[0] = Math.max(0, out[0]);
	for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], round3(out[i - 1] + MIN_LAYER_GAP));
	const last = out.length - 1;
	if (out[last] > MAX_LAYER_POSITION) {
		out[last] = MAX_LAYER_POSITION;
		for (let i = last - 1; i >= 0; i--) out[i] = Math.min(out[i], round3(out[i + 1] - MIN_LAYER_GAP));
	}
	return out;
}

/** The range a layer can be dragged in: between its two neighbours, a gap away from each, inside 0–9. */
export function positionRange(positions: LayerPositions, totalLayers: number, index: number): { min: number; max: number } {
	const list = positionList(positions, totalLayers);
	return {
		min: index > 0 ? round3(list[index - 1] + MIN_LAYER_GAP) : 0,
		max: index < totalLayers - 1 ? round3(list[index + 1] - MIN_LAYER_GAP) : MAX_LAYER_POSITION,
	};
}

/** One layer to a position, stopped by its neighbours. The same positions (same reference) when nothing changes. */
export function withLayerPosition(positions: LayerPositions, totalLayers: number, index: number, target: number): LayerPositions {
	if (!Number.isFinite(target) || index < 0 || index >= totalLayers) return positions;
	const list = positionList(positions, totalLayers);
	const { min, max } = positionRange(positions, totalLayers, index);
	const value = Math.min(max, Math.max(min, round3(target)));
	if (value === list[index]) return positions;
	list[index] = value;
	return normalized(list);
}

/** Double tap: a layer back to its own index, or as near as its neighbours leave it. */
export const withLayerPositionReset = (positions: LayerPositions, totalLayers: number, index: number): LayerPositions =>
	withLayerPosition(positions, totalLayers, index, index);

/** A new layer at `newIndex` (right above the layer it was made from): halfway to the next one, or one step in front
 *  when it is the last; the rest make room if there is none. Nothing moved, nothing changes. */
export function withLayerInserted(positions: LayerPositions, totalLayers: number, newIndex: number): LayerPositions {
	if (!positions) return null;
	const list = positionList(positions, totalLayers);
	const at = Math.max(1, Math.min(totalLayers, newIndex));
	const behind = list[at - 1];
	list.splice(at, 0, at < totalLayers ? (behind + list[at]) / 2 : behind + 1);
	return normalized(fitted(list));
}

/** Layers that came in together on top, from index `first` on, as far apart as they were (`offsets`, from the first of
 *  them). The first stands where a new layer would; when the last one would pass the front end the block steps back, and
 *  closes up only if there is no other room. The ones that were there do not move while the gaps fit. */
export function withBlockOnTop(positions: LayerPositions, first: number, offsets: readonly number[]): LayerPositions {
	const list = positionList(positions, first), span = offsets[offsets.length - 1];
	const nearest = first > 0 ? list[first - 1] + MIN_LAYER_GAP : 0;
	const start = Math.max(nearest, Math.min(positionOf(positions, first), MAX_LAYER_POSITION - span));
	const k = Math.max(0, Math.min(1, (MAX_LAYER_POSITION - start) / span));
	return normalized(fitted([...list, ...offsets.map(o => round3(start + o * k))]));
}

/** A layer gone (deleted, or merged onto the one below): the others stay where they were. */
export function withLayerRemoved(positions: LayerPositions, totalLayers: number, index: number): LayerPositions {
	if (!positions) return null;
	const list = positionList(positions, totalLayers);
	list.splice(index, 1);
	return normalized(list);
}

/** What a file says, made safe (utils/safeFields.ts): one position per existing layer, inside 0–9, in order and a gap
 *  apart; a value that is not a number is that layer's own index. Null when it says nothing new. */
export function readLayerPositions(raw: unknown, totalLayers: number): LayerPositions {
	if (!Array.isArray(raw)) return null;
	const list = Array.from({ length: totalLayers }, (_, i) => {
		const v: unknown = raw[i];
		return typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_LAYER_POSITION, Math.max(0, v)) : i;
	});
	return normalized(fitted(list.map(round3)));
}

export const samePositions = (a: LayerPositions, b: LayerPositions): boolean =>
	a === b || (!!a && !!b && a.length === b.length && a.every((p, i) => p === b[i]));
