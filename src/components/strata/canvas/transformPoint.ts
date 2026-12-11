import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';

/**
 * Per-layer projection params. Computed once per iteration of the layer
 * loop (renderZs.forEach) and held constant across all calls to the
 * returned projector for that layer.
 */
export type LayerProjectionParams = {
	z: number;
	isLocked3D: boolean;
	camX: number;
	camY: number;
	layerScale: number;
	layerOpacity: number;
};

/**
 * Per-frame projection params. Computed once per render() invocation
 * and shared across all layers' projectors in that frame.
 *
 * `shake` MUST be destructured from lastShakeRef.current at the
 * frame entry point by the caller — the module never touches refs.
 */
export type FrameProjectionParams = {
	isCinematic: boolean;
	camera: { x: number; y: number; z: number };
	viewZoom: number;
	viewPan: { x: number; y: number };
	centerXScreen: number;
	centerYScreen: number;
	// Logical (unscaled) center for lens distortion. Equals centerXScreen/centerYScreen
	// at renderScale 1; under HQ export the screen center scales by S but the distortion
	// normalization must use the logical center so the warp is identical at any scale.
	distortCenterX: number;
	distortCenterY: number;
	camRot: number;
	cosR: number;
	sinR: number;
	poiX: number;
	poiY: number;
	isArcOrOrbit: boolean;
	arcPivotScale: number;
	distortionK: number;
	cinematicType: string;
	shake: { x: number; y: number };
	// Flat front view only (v3.26.80): CINEMA's lens distortion applied after DRAW's projection, about this centre and
	// half-size (utils/flatView.ts, flatDistortFrame). Absent / null everywhere else: DRAW's arithmetic is untouched.
	flatDistort?: { cx: number; cy: number; hx: number; hy: number; k: number } | null;
	// 3D Formato gate (v3.29.20): the lens is centred on the frame, this point of the pre-zoom plane (utils/formatGate.ts,
	// formatDistortOrigin). Absent / null: centred on the camera axis, the arithmetic of always.
	distortOrigin?: { x: number; y: number } | null;
};

/**
 * Result of projecting a 2D world point to screen space for a given
 * layer/frame. All callers consume some subset of these fields.
 */
export type Projection = {
	x: number;
	y: number;
	scale: number;
	opacity: number;
};

/**
 * Creates a transformPoint projector for a specific layer in a specific
 * frame. Returns a closure (x, y) => Projection that maps 2D world
 * coordinates to 2D screen coordinates, applying:
 *
 *   - Drawing-mode parallax (when !frame.isCinematic): focal-length
 *     based depth scale relative to layer z.
 *   - Cinematic 3D (when frame.isCinematic): layer scale + camera
 *     rotation + arc/orbit pivot + lens distortion.
 *
 * Both the layer params and the frame params are captured by the
 * returned closure. The closure is meant to be called many times
 * (once per point of every shape on the layer) without re-deriving
 * constants. Pure within a frame: no refs, no side effects, no
 * mutation of inputs.
 *
 * @param layer Per-layer projection params
 * @param frame Per-frame projection params
 * @returns A function (x, y) => Projection for this layer/frame
 */
export const createTransformPoint = (
	layer: LayerProjectionParams,
	frame: FrameProjectionParams,
) => {
	const projectInto = createProjectInto(layer, frame);
	return (x: number, y: number): Projection => {
		const out: Projection = { x: 0, y: 0, scale: 0, opacity: 0 };
		projectInto(x, y, out);
		return out;
	};
};

/**
 * The same projection as createTransformPoint, written into `out` instead of a new object (v3.25.6): the
 * layer loop projects every point of every shape every frame, and one object per point was pure garbage.
 * The arithmetic is the original, expression for expression, so the result is bit-identical.
 */
export const createProjectInto = (
	layer: LayerProjectionParams,
	frame: FrameProjectionParams,
) => (x: number, y: number, out: Projection): void => {
	// Drawing Mode Parallax
	if (!frame.isCinematic) {
		const dDraw = layer.z - frame.camera.z;
		const sDraw = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + dDraw);
		const sx = x * sDraw;
		const sy = y * sDraw;
		out.x = frame.centerXScreen + (sx * frame.viewZoom) + frame.viewPan.x;
		out.y = frame.centerYScreen + (sy * frame.viewZoom) + frame.viewPan.y;
		out.scale = sDraw * frame.viewZoom;
		out.opacity = 1;
		// Flat front view (v3.26.80): CINEMA's lens distortion, f = 1 + k·r², on the point DRAW's projection placed, about the
		// Formato frame (or the viewport). With k < 0 (barrel) r² is capped at 1/(3|k|), where r·(1 + k·r²) stops growing:
		// beyond it CINEMA's formula folds — far vertices cross the centre and land inside the frame, which DRAW-scale geometry
		// reaches (no perspective shrink, zoom, a small frame). Inside that radius it is CINEMA's function exactly
		// (docs/flat-view-proposal.md §13.6, option A, Moisés' decision).
		const fd = frame.flatDistort;
		if (fd) {
			const dx = out.x - fd.cx, dy = out.y - fd.cy;
			const nx = dx / fd.hx, ny = dy / fd.hy;
			const r2 = nx * nx + ny * ny;
			const f = 1 + fd.k * (fd.k < 0 ? Math.min(r2, 1 / (-3 * fd.k)) : r2);
			out.x = fd.cx + dx * f;
			out.y = fd.cy + dy * f;
		}
		return;
	}

	// Cinematic 3D
	let sx = (x - layer.camX) * layer.layerScale;
	let sy = (y - layer.camY) * layer.layerScale;

	if (!layer.isLocked3D && frame.camRot !== 0) {
		const rx = sx * frame.cosR - sy * frame.sinR;
		const ry = sx * frame.sinR + sy * frame.cosR;
		sx = rx; sy = ry;
	}
	if (frame.isArcOrOrbit && !layer.isLocked3D) {
		const idealCamX = frame.camera.x - frame.shake.x;
		const idealCamY = frame.camera.y - frame.shake.y;

		sx += (idealCamX - frame.poiX) * frame.arcPivotScale;
		if (frame.cinematicType === 'orbit') sy += (idealCamY - frame.poiY) * frame.arcPivotScale;
	}

	let distFactor = 1;
	if (frame.distortionK !== 0 && !layer.isLocked3D && frame.distortOrigin) {
		const o = frame.distortOrigin;
		const dx = sx - o.x, dy = sy - o.y;
		const nx = dx / frame.distortCenterX;
		const ny = dy / frame.distortCenterY;
		distFactor = 1 + frame.distortionK * (nx*nx + ny*ny);
		sx = o.x + dx * distFactor; sy = o.y + dy * distFactor;
	} else if (frame.distortionK !== 0 && !layer.isLocked3D) {
		const nx = sx / frame.distortCenterX;
		const ny = sy / frame.distortCenterY;
		const r2 = nx*nx + ny*ny;
		distFactor = 1 + frame.distortionK * r2;
		sx *= distFactor; sy *= distFactor;
	}

	out.x = frame.centerXScreen + (sx * frame.viewZoom) + frame.viewPan.x;
	out.y = frame.centerYScreen + (sy * frame.viewZoom) + frame.viewPan.y;
	out.scale = layer.layerScale * frame.viewZoom;
	out.opacity = layer.layerOpacity;
};
