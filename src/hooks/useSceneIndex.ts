import { useEffect, useRef, type MutableRefObject } from 'react';
import { cameraWaypoints } from '../components/strata/canvas/cameraWaypoints';
import type { AppState, Shape, Waypoint } from '../types/strataTypes';
import { depthPositions } from '../utils/layerDepth';

export type SceneIndex = {
	/** The shapes of each layer, by z, in paint order; and the z of the layers that hold any, back to front. */
	shapesByZRef: MutableRefObject<Map<number, Shape[]>>;
	sortedZsRef: MutableRefObject<number[]>;
	/** The stops of Narrativa's camera (canvas/cameraWaypoints.ts). Of CINEMA only: in DRAW, those of the last time in it. */
	waypointsRef: MutableRefObject<Waypoint[]>;
};

/** What the render looks up in the drawing, worked out when the shapes change and not on every frame. */
export function useSceneIndex(state: AppState): SceneIndex {
	const shapesByZRef = useRef(new Map<number, Shape[]>());
	const sortedZsRef = useRef<number[]>([]);
	const waypointsRef = useRef<Waypoint[]>([]);

	useEffect(() => {
		const byZ = new Map<number, Shape[]>();
		for (const s of state.shapes) {
			const layer = byZ.get(s.zIndex);
			if (layer) layer.push(s); else byZ.set(s.zIndex, [s]);
		}
		shapesByZRef.current = byZ;
		sortedZsRef.current = Array.from(byZ.keys()).sort((a, b) => b - a);
	}, [state.shapes]);

	const positions = depthPositions(state), isCinema = state.mode === 'cinematic';
	useEffect(() => {
		// They go through every point of the drawing: not on every stroke.
		if (isCinema) waypointsRef.current = cameraWaypoints(state);
	// eslint-disable-next-line react-hooks/exhaustive-deps -- what cameraWaypoints reads of the state
	}, [isCinema, state.shapes, state.locked3DLayers, state.hiddenLayers, positions]);

	return { shapesByZRef, sortedZsRef, waypointsRef };
}
