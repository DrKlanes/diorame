// «Recorrido»: the video of Narrativa that lasts the whole tour and plays as a loop (docs/viaje-narrativa.md). How long it is,
// what it may weigh, and the effects with a clock of their own, brought round in that time. The camera closes itself
// (cinematicCamera.ts, StoryLoop); «Tinta viva» already does in any export of several frames (livingInkFrame.ts).
import type { AppState, CameraState } from '../../../types/strataTypes';
import { storyTourSeconds } from './cinematicCamera';
import { DOF_SWEEP_HOLD_MAX, dofSweepHold } from './dofSweep';
import { sweepLayersOf } from './frameFocus';
import type { RenderContext } from './renderContext';
import type { Particle } from './renderParticles';

/** Seconds of the tour, or null where there is none to offer: another camera, the flipbook, fewer than two stops. */
export function tourSeconds(state: Pick<CameraState, 'mode' | 'cinematicType' | 'cinematicSpeed' | 'isAnimationMode'>, stops: number): number | null {
	const speed = state.cinematicSpeed ?? 1;
	if (state.mode !== 'cinematic' || state.cinematicType !== 'storytelling' || state.isAnimationMode || stops < 2 || !(speed > 0)) return null;
	return storyTourSeconds(stops, speed);
}

/**
 * From this size on the interface warns. The MP4 is put together in memory, where for a moment there are about three copies
 * of it (Mediabunny's samples or buffer, the finished file and its Blob). The limits are just over the heaviest 30 s video
 * already offered on each kind of device (about 190 MB on a 4:3 iPad, 450 MB on desktop).
 */
const HEAVY_TOUCH = 200e6;
const HEAVY_DESKTOP = 500e6;
export const isHeavyVideo = (bytes: number, touch: boolean): boolean => bytes > (touch ? HEAVY_TOUCH : HEAVY_DESKTOP);

/** DoF «Barrido»: the time per layer nearest to the chosen one with which the sweep makes a whole number of trips there and back. */
export function sweepHoldInLoop(hold: number, layers: number, seconds: number): number {
	if (layers < 2) return hold;
	const trip = seconds / (2 * (layers - 1));
	return trip / Math.max(1, Math.round(trip / dofSweepHold(hold)), Math.ceil(trip / DOF_SWEEP_HOLD_MAX));
}

/** The state the loop is drawn with. */
export function stateInLoop(state: AppState, scene: Pick<RenderContext, 'sortedZs' | 'shapesByZ'>, seconds: number): AppState {
	const layers = sweepLayersOf(state, scene);
	if (!layers) return state;
	return { ...state, postProcessing: { ...state.postProcessing, focusSweepHold: sweepHoldInLoop(state.postProcessing.focusSweepHold, layers.length, seconds) } };
}

/**
 * The particles drift in a straight line and never come back. In the loop each one goes round a circle as long as what it
 * would have travelled, leaving in its own direction at its own speed, and rocks instead of spinning. Returns what puts
 * them where frame `i` has them; `renderParticles` no longer moves them.
 */
export function particlesInLoop(particles: Particle[], stepsPerFrame: number, total: number): (i: number) => void {
	const TAU = 2 * Math.PI, wrap = (v: number, half: number) => ((v + half) % (2 * half) + 2 * half) % (2 * half) - half;
	const steps = stepsPerFrame * total;
	const from = particles.map(p => ({ x: p.x, y: p.y, rotation: p.rotation, vx: p.vx * steps / TAU, vy: p.vy * steps / TAU, spin: p.rotationSpeed * steps / TAU }));
	for (const p of particles) p.vx = p.vy = p.rotationSpeed = 0;
	return i => {
		const sin = Math.sin(TAU * i / total), turn = 1 - Math.cos(TAU * i / total);
		particles.forEach((p, k) => {
			const f = from[k];
			p.x = wrap(f.x + f.vx * sin - f.vy * turn, 1500);
			p.y = wrap(f.y + f.vy * sin + f.vx * turn, 1000);
			p.rotation = f.rotation + f.spin * sin;
		});
	};
}
