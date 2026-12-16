import { useEffect, type Dispatch, type MutableRefObject, type RefObject } from 'react';
import { ORBIT_REST, sameOrbitView, setCinemaStage } from '../utils/orbitView';
import type { OrbitState } from '../components/strata/canvas/cinematicCamera';
import type { Action } from '../types/strataActions';
import type { OrbitView } from '../types/strataTypes';

const poseOf = (o: OrbitState): OrbitView => ({ azimuth: o.targetAzimuth, elevation: o.targetElevation, panX: o.panOffsetX, panY: o.panOffsetY });

/**
 * Keeps the project's Órbita pose (state.orbitView, saved in the .dior) and the live one (StrataCanvas's orbitRef) in
 * step (v3.31.36), without touching the canvas handlers or the render loop:
 * - project → camera: when the project's pose is not the live one (a file opened, a new project), the camera jumps to
 *   it. After a gesture they are equal and nothing is written, so the camera's own smoothing goes on.
 * - camera → project: when a pointer or touch gesture ends in Órbita, the pose it left is dispatched (one action per
 *   gesture, never from the animation). Its own passive window listeners: the canvas handlers stay as they are.
 * Also keeps the size of the stage for what is saved (utils/orbitView.ts: cinemaWindow).
 */
export function useOrbitPose(orbitRef: MutableRefObject<OrbitState>, orbitView: OrbitView | null, inOrbit: boolean, dispatch: Dispatch<Action>, stageRef: RefObject<HTMLElement | null>): void {
	useEffect(() => {
		const v = orbitView ?? ORBIT_REST;
		if (sameOrbitView(poseOf(orbitRef.current), v)) return;
		Object.assign(orbitRef.current, { azimuth: v.azimuth, elevation: v.elevation, targetAzimuth: v.azimuth, targetElevation: v.elevation, panOffsetX: v.panX, panOffsetY: v.panY });
	}, [orbitView, orbitRef]);

	useEffect(() => {
		if (!inOrbit) return;
		const commit = () => {
			const pose = poseOf(orbitRef.current);
			if (!sameOrbitView(pose, orbitView ?? ORBIT_REST)) dispatch({ type: 'SET_ORBIT_VIEW', payload: pose });
		};
		const events = ['pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const;
		events.forEach(e => window.addEventListener(e, commit, { passive: true }));
		return () => events.forEach(e => window.removeEventListener(e, commit));
	}, [inOrbit, orbitView, orbitRef, dispatch]);

	useEffect(() => {
		// The canvas container is sized to the Formato gate: the stage is its parent (useFormatGate's reference).
		const el = stageRef.current?.parentElement;
		if (!el) return;
		const measure = () => setCinemaStage(el.clientWidth, el.clientHeight);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	}, [stageRef]);
}
