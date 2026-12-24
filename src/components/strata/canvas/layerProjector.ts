import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';
import { createProjectInto, type FrameProjectionParams, type LayerProjectionParams, type Projection } from './transformPoint';

type ProjectInto = (x: number, y: number, out: Projection) => void;
/** Every point of an outline (x, y, x, y…) on screen, moved by (dx, dy), into `out`. */
type ProjectRun = (xy: Float64Array, n: number, dx: number, dy: number, out: Float64Array) => void;

/** The projection of a layer in a frame, ready for its shapes. */
export type LayerProjector = {
	/** One point, written into `out`. */
	into: ProjectInto;
	/** One point. */
	point: (x: number, y: number) => Projection;
	run: ProjectRun;
	/** The same at every point of the layer. */
	scale: number;
	opacity: number;
	/** No lens: a box of the layer holds on screen what it holds in it. */
	isStraight: boolean;
};

function projector(into: ProjectInto, run: ProjectRun, isStraight: boolean): LayerProjector {
	const point = (x: number, y: number): Projection => {
		const out: Projection = { x: 0, y: 0, scale: 0, opacity: 0 };
		into(x, y, out);
		return out;
	};
	const { scale, opacity } = point(0, 0);
	return { into, point, run, scale, opacity, isStraight };
}

const pointByPoint = (into: ProjectInto): ProjectRun => {
	const p: Projection = { x: 0, y: 0, scale: 0, opacity: 0 };
	return (xy, n, dx, dy, out) => {
		for (let i = 0; i < 2 * n; i += 2) {
			into(xy[i], xy[i + 1], p);
			out[i] = p.x + dx;
			out[i + 1] = p.y + dy;
		}
	};
};

/**
 * What createProjectInto does to a point, for a whole outline: what does not change from one point to the next is worked out
 * once. A drawing is hundreds of thousands of points, projected again on every frame. Same operations in the same order, so
 * the same numbers to the last bit (tests/layerProjector.test.ts).
 */
function straightRun(layer: LayerProjectionParams, frame: FrameProjectionParams): ProjectRun {
	const { centerXScreen: cx, centerYScreen: cy, viewZoom: zoom, cosR, sinR } = frame;
	const panX = frame.viewPan.x, panY = frame.viewPan.y;
	if (!frame.isCinematic) {
		const s = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + (layer.z - frame.camera.z));
		return (xy, n, dx, dy, out) => {
			for (let i = 0; i < 2 * n; i += 2) {
				out[i] = cx + (xy[i] * s * zoom) + panX + dx;
				out[i + 1] = cy + (xy[i + 1] * s * zoom) + panY + dy;
			}
		};
	}
	const { camX, camY, layerScale, isLocked3D } = layer;
	const turns = !isLocked3D && frame.camRot !== 0;
	const pivots = !isLocked3D && frame.isArcOrOrbit;
	const pivotX = pivots ? (frame.camera.x - frame.shake.x - frame.poiX) * frame.arcPivotScale : 0;
	const pivotY = pivots && frame.cinematicType === 'orbit' ? (frame.camera.y - frame.shake.y - frame.poiY) * frame.arcPivotScale : 0;
	return (xy, n, dx, dy, out) => {
		for (let i = 0; i < 2 * n; i += 2) {
			let sx = (xy[i] - camX) * layerScale;
			let sy = (xy[i + 1] - camY) * layerScale;
			if (turns) {
				const rx = sx * cosR - sy * sinR;
				sy = sx * sinR + sy * cosR;
				sx = rx;
			}
			out[i] = cx + ((sx + pivotX) * zoom) + panX + dx;
			out[i + 1] = cy + ((sy + pivotY) * zoom) + panY + dy;
		}
	};
}

export function createLayerProjector(layer: LayerProjectionParams, frame: FrameProjectionParams): LayerProjector {
	const into = createProjectInto(layer, frame);
	const lens = frame.isCinematic ? frame.distortionK !== 0 && !layer.isLocked3D : !!frame.flatDistort;
	return projector(into, lens ? pointByPoint(into) : straightRun(layer, frame), !lens);
}

/** A projection with something in front of it (scenePreview.ts). */
export const projectorOf = (into: ProjectInto): LayerProjector => projector(into, pointByPoint(into), false);
