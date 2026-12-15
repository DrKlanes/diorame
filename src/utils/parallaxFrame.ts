// The «window» parallax of the phone viewer (docs/mobile-parallax-investigacion.md §3): CINEMA's own layer scale, a plane
// that stays still, and an eye that slides sideways. One source for the viewer and, later, for the editor's guide.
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
 * in projection units). `convergence`: 0 = the back layer stays still … 1 = the front one.
 */
export function buildParallax(layersIn: readonly ParallaxLayerIn[], optics: ParallaxOptics, shortSide: number, amplitude: number, convergence: number): Parallax {
	const layers: ParallaxLayer[] = [];
	for (const l of layersIn) {
		const s = layerScaleOf(l, optics);
		if (s) layers.push({ index: l.index, locked: l.locked, scale: s.scale, opacity: s.opacity });
	}
	const moving = layers.filter(l => !l.locked).map(l => l.scale);
	const sMin = moving.length ? Math.min(...moving) : 1, sMax = moving.length ? Math.max(...moving) : 1;
	const s0 = sMin + Math.min(1, Math.max(0, convergence)) * (sMax - sMin);
	const spread = Math.max(s0 - sMin, sMax - s0);
	const eMax = spread > 1e-9 ? amplitude * shortSide / spread : 0;
	return {
		layers, s0, eMax,
		offset: (layer, ex, ey) => layer.locked ? { x: 0, y: 0 } : { x: ex * eMax * (s0 - layer.scale), y: ey * eMax * (s0 - layer.scale) },
		margin: layer => layer.locked ? 0 : eMax * Math.abs(s0 / layer.scale - 1),
	};
}

export type ParallaxBox = { x: number; y: number; w: number; h: number };

/** The largest rectangle of `aspect` (width / height) centred in `box`: what a screen of that shape shows of a box that fills it. */
export function coverWindow(box: ParallaxBox, aspect: number): ParallaxBox {
	const w = Math.min(box.w, box.h * aspect), h = w / aspect;
	return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/**
 * The Formato frame on the viewer's projection plane (v3.31.21): the frame is the window, so it sits on the plane that
 * stays still (scale `s0`). What lies behind shows more than the frame and moves; what lies in front shows less. The
 * viewer projects every layer about `centre` (the point of interest, or the origin).
 */
export const frameOnProjection = (rect: ParallaxBox, centre: { x: number; y: number }, s0: number): ParallaxBox =>
	({ x: (rect.x - centre.x) * s0, y: (rect.y - centre.y) * s0, w: rect.w * s0, h: rect.h * s0 });

/**
 * The editor's guide for ONE layer and one screen shape: what the viewer shows of that layer at rest when it opens on the
 * frame (`window`, in the layer's own drawing units), and how much more the layer must cover on each side for a full
 * tilt (`margin`, same units). `layers` are the ones the viewer will draw; the same functions lay the viewer out.
 */
export function viewerGuide(
	rect: ParallaxBox, centre: { x: number; y: number }, optics: ParallaxOptics, layers: readonly ParallaxLayerIn[], layerIndex: number,
	aspect: number, amplitude: number, convergence: number,
): { window: ParallaxBox; margin: number } | null {
	const win = coverWindow(frameOnProjection(rect, centre, buildParallax(layers, optics, 1, 0, convergence).s0), aspect);
	const parallax = buildParallax(layers, optics, Math.min(win.w, win.h), amplitude, convergence);
	const l = parallax.layers.find(p => p.index === layerIndex);
	if (!l) return null;
	const cx = l.locked ? 0 : centre.x, cy = l.locked ? 0 : centre.y;
	return { window: { x: cx + win.x / l.scale, y: cy + win.y / l.scale, w: win.w / l.scale, h: win.h / l.scale }, margin: parallax.margin(l) };
}
