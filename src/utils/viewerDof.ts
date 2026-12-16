// The diorama viewer's depth of field (v3.31.38): one layer in focus, chosen by whoever looks, and every other one as
// soft as a lens would draw it. The blur is made once per layer and focus (viewer/viewerDofBake.ts); a frame only draws
// the bitmap there is. Pure: numbers in, numbers out. (v3.31.35–37 swept the focus through the scene and mixed a sharp
// bitmap with one soft one: a cross-fade is not a smaller blur, and it showed.)

/** The blur per unit of |scale ÷ the scale in focus − 1|, as a share of the screen's short side (device px). */
export const VIEWER_DOF_GAIN = 0.012;
/** The most a layer is blurred, same unit: far foregrounds stay readable. */
export const VIEWER_DOF_MAX = 0.016;
/** Below this many device px a layer is drawn sharp: a blur that small only costs. */
export const VIEWER_DOF_SHARP_PX = 1.5;

/**
 * The blur of a layer drawn at `scale` with the focus on the plane drawn at `focusScale`, in device px (0 = sharp).
 * A lens's circle of confusion grows with |1/d − 1/d₀|, and a layer's scale is focal ÷ its distance: so the blur follows
 * the difference of the scales — what is in front of the focus goes soft faster than what is behind it, as in a camera.
 */
export function viewerDofRadius(scale: number, focusScale: number, shortSide: number): number {
	if (!(scale > 0) || !(focusScale > 0)) return 0;
	const r = Math.min(VIEWER_DOF_MAX, VIEWER_DOF_GAIN * Math.abs(scale / focusScale - 1)) * shortSide;
	return r < VIEWER_DOF_SHARP_PX ? 0 : r;
}

/**
 * The layer the focus starts on: the one at the drawing's point of interest when it has one (what CINEMA frames), else
 * the middle of the scene. `layers`: their indices, back to front. @returns one of those indices (0 with none)
 */
export function viewerDofStart(layers: readonly number[], poiLayer: number | null): number {
	if (!layers.length) return 0;
	const want = poiLayer ?? layers[Math.floor((layers.length - 1) / 2)];
	return layers.reduce((best, l) => Math.abs(l - want) < Math.abs(best - want) ? l : best, layers[0]);
}
