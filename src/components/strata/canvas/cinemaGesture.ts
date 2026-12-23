import type { AppState } from '../../../types/strataTypes';
import { distanceForScale, viewDepth } from './cinemaDistance';
import { framingOf, grabDepth, grabbedLayerZ, inkBox, limitFraming, panStep, pixelArtStep, type Framing, type InkBox, type ScreenPoint, type ViewSize } from './cinemaPan';
import { frameLens } from './cinemaFraming';
import type { DrawnFrameOptics } from './renderContext';

/**
 * One or two points on the canvas in a CINEMA preset, event by event: one drags the framing (canvas/cinemaPan.ts),
 * two drag it and move the camera's distance at once (canvas/cinemaDistance.ts), as DRAW's two fingers pan and zoom.
 *
 * Nothing happens until the points leave a slop: a tap that trembles is a tap. The gesture is anchored where it
 * leaves it, so it starts without a jump; every pan step is taken from the last one, so going from one finger to two
 * and back, and lifting, leave everything where it was. The zoom is anchored where the two fingers started it.
 *
 * Pure: no React, no DOM. hooks/useCinemaGesture.ts feeds it the canvas's touches and the mouse.
 */

// Two fingers that travel together never keep their distance to the pixel: the zoom starts past this change of it.
export const PINCH_SLOP = 10;

export type FramingGestureIO = {
	getState: () => AppState;
	getOptics: () => DrawnFrameOptics | null;
	getSize: () => ViewSize;
	setFraming: (framing: Framing) => void;
	setDistance: (offset: number) => void;
	/** A drag, and two fingers, are never half of a double tap. */
	disarmDoubleTap: () => void;
};

type Landed = { centre: ScreenPoint; spread: number; count: number; slop: number };
type Live = {
	prev: ScreenPoint;
	/** The layer the gesture holds (layer-space z), or null: the plane the preset looks at. */
	grabbedZ: number | null;
	/** Where the points have taken the framing, and the framing that was set: the same but in pixel art, which moves by whole pixels. */
	target: Framing;
	framing: Framing;
	offset: number;
	box: InkBox;
	pinch: { spread: number; offset: number; depth: number } | null;
};

const centreOf = (points: readonly ScreenPoint[]): ScreenPoint =>
	points.length === 1 ? { x: points[0].x, y: points[0].y } : { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
const spreadOf = (points: readonly ScreenPoint[]): number =>
	points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0;

export const createFramingGesture = (io: FramingGestureIO) => {
	let landed: Landed | null = null;
	let live: Live | null = null;

	const pinchFrom = (spread: number, offset: number) =>
		spread > 0 ? { spread, offset, depth: viewDepth({ ...io.getState(), viewZoomOffset: offset }, io.getOptics()) } : null;

	return {
		/** The points on the canvas changed (one landed or lifted). `slop`: how far a point travels before it drags. */
		set(points: readonly ScreenPoint[], slop: number) {
			if (points.length === 0 || points.length > 2) { landed = null; live = null; return; }
			if (points.length === 2) io.disarmDoubleTap();
			const centre = centreOf(points), spread = spreadOf(points);
			// Already under way: the gesture goes on from where the points are now, with nothing to make up for.
			if (live) { live.prev = centre; live.pinch = pinchFrom(spread, live.offset); return; }
			landed = { centre, spread, count: points.length, slop };
		},

		move(points: readonly ScreenPoint[]) {
			if (points.length === 0 || points.length > 2) return;
			const centre = centreOf(points), spread = spreadOf(points);
			const state = io.getState(), optics = io.getOptics(), size = io.getSize();

			if (!live) {
				if (!landed || landed.count !== points.length) return;
				const travelled = Math.hypot(centre.x - landed.centre.x, centre.y - landed.centre.y) > landed.slop;
				const pinched = points.length === 2 && Math.abs(spread - landed.spread) > PINCH_SLOP;
				if (!travelled && !pinched) return;
				// Anchored HERE, not where the points landed: the slop is not made up for in one jump.
				live = {
					prev: centre,
					grabbedZ: grabbedLayerZ(state, optics, size, landed.centre),
					target: framingOf(state),
					framing: framingOf(state),
					offset: state.viewZoomOffset,
					box: inkBox(state),
					pinch: pinchFrom(spread, state.viewZoomOffset),
				};
				landed = null;
				io.disarmDoubleTap();
				return;
			}

			const offset = live.pinch && spread > 0 ? distanceForScale(live.pinch.offset, live.pinch.depth, spread / live.pinch.spread) : live.offset;
			const step = panStep(state, optics, size, live.grabbedZ, live.prev, centre, live.offset, offset);
			live.prev = centre;
			if (offset !== live.offset) { live.offset = offset; io.setDistance(offset); }
			if (!step) return;
			live.target = limitFraming(
				{ x: live.target.x + step.x, y: live.target.y + step.y, z: live.target.z },
				live.target, live.box, size, grabDepth(state, optics, live.grabbedZ, offset), frameLens(state, optics).frameFocalLength,
			);
			const pixel = pixelArtStep(state, optics, live.target.z);
			const next = pixel > 0 ? {
				x: live.framing.x + Math.round((live.target.x - live.framing.x) / pixel) * pixel,
				y: live.framing.y + Math.round((live.target.y - live.framing.y) / pixel) * pixel,
				z: live.target.z,
			} : live.target;
			if (next.x === live.framing.x && next.y === live.framing.y) return;
			live.framing = next;
			io.setFraming(next);
		},

		/** True from the moment the points left the slop until the last one lifts. */
		isLive: () => live !== null,
	};
};
