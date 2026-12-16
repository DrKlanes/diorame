// The «window» parallax of the phone viewer (docs/mobile-parallax-investigacion.md §3): CINEMA's own layer scale, a plane
// that stays still, and an eye that slides sideways. One source for the viewer and its tests.
// Pure: numbers in, numbers out.
import { CINEMATIC_DEPTH_MULTIPLIER } from '../components/strata/canvas/cinematicCamera';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { NEAR_CLIP } from '../constants/renderConstants';

export type ParallaxOptics = { focalLength: number; viewZoomOffset: number; layerSpacingFactor: number; cameraZ: number };
export type ParallaxLayerIn = { index: number; locked: boolean };
export type ParallaxLayer = { index: number; locked: boolean; scale: number; opacity: number };

/** CINEMA's camera Z when it looks at the scene head-on (the centre of Arc, Zoom, Crane and Truck). */
export function restCameraZ(totalLayers: number, poiZ: number | null): number {
	const centerZ = poiZ !== null ? poiZ * CINEMATIC_DEPTH_MULTIPLIER : ((totalLayers - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER;
	return centerZ + 1200;
}

/** layerScale and layerOpacity as renderLayerBody.ts computes them in CINEMA (no animation); null behind the near clip. */
export function layerScaleOf(layer: ParallaxLayerIn, o: ParallaxOptics): { scale: number; opacity: number } | null {
	const baseZ = layer.index * -BASE_DEPTH_STEP * o.layerSpacingFactor;
	const shapeZ = layer.locked ? baseZ : baseZ * CINEMATIC_DEPTH_MULTIPLIER;
	const camZ = layer.locked ? 0 : o.cameraZ + o.viewZoomOffset;
	const d = o.focalLength + shapeZ - camZ;
	if (d <= NEAR_CLIP) return null;
	const opacity = d < 250 ? Math.max(0, (d - NEAR_CLIP) / 200) : 1;
	return opacity > 0 ? { scale: o.focalLength / d, opacity } : null;
}

/**
 * The point of the drawing a layer is laid out around: the camera, or, for a layer fixed in 3D (CINEMA gives it neither
 * camera nor pivot), the `pin` that undoes the shift of the window in Órbita (utils/orbitView.ts); 0 elsewhere.
 */
export const layerCentreOf = (l: ParallaxLayer, cam: { x: number; y: number }, pin: { x: number; y: number }): { x: number; y: number } =>
	l.locked ? { x: pin.x / l.scale, y: pin.y / l.scale } : cam;

export type Parallax = {
	layers: ParallaxLayer[];
	/** Scale of the plane that does not move. */
	s0: number;
	/** How far the eye travels at full tilt, in the units of the projection (world units at scale 1). */
	eMax: number;
	/** Shift of a layer on the projection plane for an eye at (ex, ey), each in −1…1. Pinned layers stay. */
	offset(layer: ParallaxLayer, ex: number, ey: number): { x: number; y: number };
	/** What a layer must cover beyond the window at rest, each side, in its own drawing units. */
	margin(layer: ParallaxLayer): number;
};

/**
 * `amplitude`: the travel on screen of the layer that moves most, as a fraction of `shortSide` (the window's short side
 * in projection units). `convergence`: 0 = the back layer stays still … 1 = the front one; in between, halfway between
 * two neighbouring layers (`stillPlaneScale`).
 */
export function buildParallax(layersIn: readonly ParallaxLayerIn[], optics: ParallaxOptics, shortSide: number, amplitude: number, convergence: number): Parallax {
	const layers: ParallaxLayer[] = [];
	for (const l of layersIn) {
		const s = layerScaleOf(l, optics);
		if (s) layers.push({ index: l.index, locked: l.locked, scale: s.scale, opacity: s.opacity });
	}
	const moving = layers.filter(l => !l.locked).map(l => l.scale);
	const sMin = moving.length ? Math.min(...moving) : 1, sMax = moving.length ? Math.max(...moving) : 1;
	const s0 = stillPlaneScale(convergence, moving);
	const spread = Math.max(s0 - sMin, sMax - s0);
	const eMax = spread > 1e-9 ? amplitude * shortSide / spread : 0;
	return {
		layers, s0, eMax,
		offset: (layer, ex, ey) => layer.locked ? { x: 0, y: 0 } : { x: ex * eMax * (s0 - layer.scale), y: ey * eMax * (s0 - layer.scale) },
		margin: layer => layer.locked ? 0 : eMax * Math.abs(s0 / layer.scale - 1),
	};
}

/**
 * The scale of the plane that stays still (v3.31.34): never on a layer, always halfway between two neighbours. A layer
 * on the plane, or close to it, does not move at all between a back that recedes and a front that comes forward, and
 * reads as stuck (Moisés, the bee of the example scene: at 70 % of the range of scales it sat 1.5 % from the plane).
 * `convergence` picks the gap by the layers' order, not by their scale, so the plane keeps its two neighbours whatever
 * the lens. 0 and 1 are still the back and the front layer themselves.
 */
export function stillPlaneScale(convergence: number, scales: readonly number[]): number {
	const sorted = [...new Set(scales)].sort((a, b) => a - b), last = sorted.length - 1;
	if (last < 0) return 1;
	const c = Math.min(1, Math.max(0, convergence));
	if (last === 0 || c === 0) return sorted[0];
	if (c === 1) return sorted[last];
	const gap = Math.min(last - 1, Math.floor(c * last));
	return (sorted[gap] + sorted[gap + 1]) / 2;
}

export type ParallaxBox = { x: number; y: number; w: number; h: number };

/**
 * The Formato frame on the viewer's projection plane (v3.31.21): the frame is the window, so it sits on the plane that
 * stays still (scale `s0`). What lies behind shows more than the frame and moves; what lies in front shows less. The
 * viewer projects every layer about `centre` (the point of interest, or the origin).
 */
export const frameOnProjection = (rect: ParallaxBox, centre: { x: number; y: number }, s0: number): ParallaxBox =>
	({ x: (rect.x - centre.x) * s0, y: (rect.y - centre.y) * s0, w: rect.w * s0, h: rect.h * s0 });
