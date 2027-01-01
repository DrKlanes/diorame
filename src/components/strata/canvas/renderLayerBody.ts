import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';
import { DRAW_FOCAL_LENGTH, NEAR_CLIP } from '../../../constants/renderConstants';
import type { Shape } from '../../../types/strataTypes';
import type { LayerProjectionParams, FrameProjectionParams } from './transformPoint';
import { createLayerProjector, projectorOf } from './layerProjector';
import { renderParticles } from './renderParticles';
import { renderTextShape } from './renderTextShape';
import { renderImageShape } from './renderImageShape';
import { renderPathShape, type PathShapeParams } from './renderPathShape';
import { shapeWiggle } from './shapeWiggle';
import { layerLight } from './light';
import { moveTransformPreview } from './moveTransformPreview';
import { inkFrameOf, livingInkPoints } from './livingInkFrame';
import { sceneProjection } from './scenePreview';
import { mirrorOf } from '../../../utils/symmetryAxis';
import { renderLiveStroke } from './renderLiveStroke';
import { paintLiveBrush } from './growingStroke';
import { liveHole } from './liveBrushShapes';
import { composeLayer, composeLayerStart, composeLayerEnd, composeOptions } from './composeLayer';
import type { PixelArtBatch } from './pixelArtBatch';
import type { LayerBase } from './drawLayerCache';
import { movingBlurs } from './softLayer';
import { paintShapeRun } from './renderShapeRun';
import { underLineOf } from './underLine';
import type { RenderContext, PerFrameComputed } from './renderContext';
import { isFlatView, flatDistortionApplies, flatDistortFrame } from '../../../utils/flatView';
import { formatGateApplies } from '../../../utils/formatGate';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { depthPositions, depthZ } from '../../../utils/layerDepth';
import { wholeCellsOf } from './wholeCells';

/**
 * ensureCanvas — lazy create + resize. Mirrored from the local helper in
 * StrataCanvas's render useEffect. Identical implementation. Will be
 * unified into a shared util in 10b cleanup if appropriate.
 */
const ensureCanvas = (
	ref: { current: HTMLCanvasElement | null },
	w: number,
	h: number,
): HTMLCanvasElement => {
	if (!ref.current) ref.current = document.createElement('canvas');
	if (ref.current.width !== w || ref.current.height !== h) {
		ref.current.width = w; ref.current.height = h;
	}
	return ref.current;
};

// Wiggle offset of the shape being painted (written by shapeWiggle; one object, reused).
const wiggle = { x: 0, y: 0 };

/**
 * Renders one layer of the layer loop (the callback of renderZs.forEach
 * in the original render() in StrataCanvas, L1349–L1642).
 *
 * Sub-phases:
 *   1. Per-layer projection setup (dz, scale, opacity, near-clip)
 *   2. Layer ctx init (clearRect on helperCanvas)
 *   3. The projector of this layer in this frame
 *   4. Particles (if cinematic + particles enabled)
 *   5. Shapes loop (delegates to renderPathShape, renderTextShape and renderImageShape)
 *   6. Live stroke (if drawing + this is the active z) — SKIPPED when
 *      rc.skipLiveStroke is true (animation playback)
 *   7. composeLayer (if any content was drawn)
 *
 * NO refs are read or written by this function except via rc and pfc.
 *
 * @param z         The layer's z-index value (negative, multiple of BASE_DEPTH_STEP)
 * @param rc        RenderContext bundling all refs, state, and overrides
 * @param offCtx    Offscreen canvas context (shared across layers)
 * @param pfc       Pre-computed per-frame values shared across all layers
 * @param base      Live DRAW, active layer (drawLayerCache.ts): its committed shapes, kept from an earlier frame or to keep
 * @returns         true if the layer had anything to paint
 */
export function renderLayer(
	z: number,
	rc: RenderContext,
	offCtx: CanvasRenderingContext2D,
	pfc: PerFrameComputed,
	pixelBatch?: PixelArtBatch | null,
	base?: LayerBase | null,
): boolean {
	const currentState = rc.state;
	// renderScale (HQ export). 1 = live. The pixel-art snap grid (pSize) is in device
	// px, so it must be ·S to keep blocks at the same relative size in HQ. Camera/viewPan
	// quantization stays in LOGICAL space (renderPipeline), so only the physical-coordinate
	// snapping here scales. S=1 → byte-identical.
	const scale = rc.renderScale ?? 1;
	// A pixel-art export in whole cells (wholeCells.ts): the layer is drawn as on screen, in a canvas of its own.
	const whole = pfc.onScreen ? wholeCellsOf(rc.pixelCanvasRef.current) : null;
	const view = pfc.onScreen ?? pfc;
	const S = whole ? 1 : scale;
	const isDrawing = rc.isDrawing;
	const currentPoints = rc.currentPoints;
	const isCinematic = pfc.isCinematic;
	const fxEnabled = pfc.fxEnabled;
	const isPixelArt = pfc.isPixelArt;
	const pSize = pfc.pSize * S;
	const FL = pfc.FL;
	const effectiveCameraZ = pfc.effectiveCameraZ;
	const viewZoom = view.viewZoom;
	const viewPan = view.viewPan;
	const centerXScreen = view.centerXScreen;
	const centerYScreen = view.centerYScreen;
	const logicalCenterX = pfc.logicalCenterX;
	const logicalCenterY = pfc.logicalCenterY;
	const camRot = pfc.camRot;
	const cosR = pfc.cosR;
	const sinR = pfc.sinR;
	const poiX = pfc.poiX;
	const poiY = pfc.poiY;
	const isArcOrOrbit = pfc.isArcOrOrbit;
	const arcPivotScale = pfc.arcPivotScale;
	const distortionK = pfc.distortionK;
	const currentCamera = pfc.currentCamera;
	const w = view.w;
	const h = view.h;
	const activeZ = pfc.activeZ;
	const wiggleFrame = pfc.wiggleFrame;

	const layerIndex = Math.round(Math.abs(z / BASE_DEPTH_STEP));
	if (currentState.hiddenLayers.includes(layerIndex)) return false;

	// Flat front view: the layer projects as in DRAW — geometry, clip and fade — so `projCinematic` stands for
	// isCinematic in all of them; only its depth for fog and DoF (layerAvgZ, below) keeps CINEMA's rule. Outside the flat
	// view projCinematic === isCinematic and nothing changes.
	const isFlat = isFlatView(currentState);
	const projCinematic = isCinematic && !isFlat;
	const isLocked3D = projCinematic && currentState.locked3DLayers.includes(layerIndex);
	const shapes = rc.shapesByZ.get(z) || [];

	// Pre-calculate Layer Projection Constants
	// FIX: Only apply Cinematic Multiplier if in Cinematic Mode!
	// Apply layer spacing factor to control depth separation
	// Flatten to z=0 projection (scale 1.0 exact) when:
	//   - DRAW + animation mode (always flatten for flipbook feel), or
	//   - CINEMA + animation mode + isAnimationFlatZ ON (user chose flat playback).
	// CINEMA + animation mode + isAnimationFlatZ OFF → real depth, parallax lives.
	// shapesByZ.get(z) above still uses the real z for shape lookup — only projection changes.
	const isAnimFlat = currentState.isAnimationMode && (!projCinematic || currentState.isAnimationFlatZ);
	// «Espacio»: in CINEMA's 3D a layer stands at the depth of its position (zDepth; the same number as z while no
	// layer is moved). DRAW and the flat view's geometry keep the layer's own plane.
	const zDepth = depthZ(depthPositions(currentState), z);
	const baseZ  = isAnimFlat ? 0 : (projCinematic ? zDepth : z) * currentState.layerSpacingFactor;
	const shapeZ = isAnimFlat ? 0 : ((!projCinematic || isLocked3D) ? baseZ : baseZ * CINEMATIC_DEPTH_MULTIPLIER);
	const camX = isLocked3D ? 0 : currentCamera.x;
	const camY = isLocked3D ? 0 : currentCamera.y;
	// Flat CINEMA (zero-Z): use viewZoomOffset (= effectiveCameraZ - currentCamera.z)
	// as the camera Z, so every layer shares a uniform NON-zero dz — they stay flat
	// relative to each other, yet the zoom slider still scales the whole plane.
	// Flat DRAW keeps camZ = 0 (no zoom there). Non-flat branch is unchanged.
	// The flat view's camera is DRAW's, whose effective Z is camera.z itself (DRAW never adds viewZoomOffset).
	const camZ   = isAnimFlat
		? (projCinematic ? (effectiveCameraZ - currentCamera.z) : 0)
		: (isLocked3D ? 0 : (isFlat ? currentCamera.z : effectiveCameraZ));
	const dz = shapeZ - camZ;

	const activeFL = (!projCinematic) ? DRAW_FOCAL_LENGTH : FL;

	if (activeFL + dz <= NEAR_CLIP) return false; // Clip behind camera
	const layerScale = activeFL / (activeFL + dz);
	const layerOpacity = (activeFL + dz < 250) ? Math.max(0, ((activeFL + dz) - NEAR_CLIP) / 200) : 1;

	if (layerOpacity <= 0) return false;

	const layerCtx = (whole ? ensureCanvas(whole.layer, w, h) : rc.helperCanvasRef.current!).getContext('2d')!;
	layerCtx.clearRect(0, 0, w, h);
	// The aux canvas is shared by every layer and every frame: start each layer from a clean paint state, so a painter
	// that leaves its alpha or blend behind can never reach the next layer or frame.
	layerCtx.globalAlpha = 1;
	layerCtx.globalCompositeOperation = 'source-over';
	let hasContent = false;
	// Flat view: fog and DoF read the layer's CINEMA depth from the same camera (decision D5): CINEMA's shapeZ minus
	// effectiveCameraZ (camera.z + viewZoomOffset), pinned layers at their own plane — the dz the CINEMA branch would give.
	// In animation every frame takes the flat-Z depth instead (shapeZ 0, camZ = viewZoomOffset): one depth for
	// all frames, so fog and DoF do not flicker on playback (renderFrame neutralises the DoF the same way).
	const flatLocked = isFlat && currentState.locked3DLayers.includes(layerIndex);
	let layerAvgZ = !isFlat
		? dz
		: currentState.isAnimationMode
			? currentCamera.z - effectiveCameraZ
			: zDepth * currentState.layerSpacingFactor * (flatLocked ? 1 : CINEMATIC_DEPTH_MULTIPLIER) - (flatLocked ? 0 : effectiveCameraZ);

	const layerProjection: LayerProjectionParams = {
		z,
		isLocked3D,
		camX,
		camY,
		layerScale,
		layerOpacity,
	};
	const frameProjection: FrameProjectionParams = {
		isCinematic: projCinematic,
		camera: currentCamera,
		viewZoom,
		viewPan,
		centerXScreen,
		centerYScreen,
		distortCenterX: logicalCenterX,
		distortCenterY: logicalCenterY,
		camRot,
		cosR,
		sinR,
		poiX,
		poiY,
		isArcOrOrbit,
		arcPivotScale,
		distortionK,
		distortOrigin: pfc.distortOrigin,
		cinematicType: currentState.cinematicType,
		shake: rc.lastShakeRef.current,
		// Flat view: CINEMA's distortion on DRAW's projection, about the Formato frame or the viewport.
		flatDistort: flatDistortionApplies(isFlat, distortionK, flatLocked)
			? { ...(formatGateApplies(currentState)
				// Plana with its own camera: the canvas is the frame, so the lens is centred and sized on it.
				? { cx: centerXScreen, cy: centerYScreen, hx: centerXScreen, hy: centerYScreen }
				: flatDistortFrame(currentState.format, currentCamera.z, currentState.isAnimationMode, viewZoom, viewPan, centerXScreen, centerYScreen)), k: distortionK }
			: null,
	};
	// Move tool, drag in flight: the active layer's shapes are previewed one by one (moveTransformPreview, below); with
	// «Todas las capas» every layer's projection carries the transform (scenePreview.ts).
	const isMoving = currentState.mode === 'drawing' && currentState.tool === 'move' && rc.transformState.isActive;
	const layerProjector = createLayerProjector(layerProjection, frameProjection);
	const project = isMoving && currentState.moveAllLayers
		? projectorOf(sceneProjection(layerProjector.into, rc.transformState, scenePlaneScale(currentState, z)))
		: layerProjector;

	if (fxEnabled && currentState.postProcessingEnabled.particles && currentState.postProcessing.particles > 0.01) {
		const particlesHadContent = renderParticles(
			layerCtx,
			rc.particles,
			project.point,
			{
				z: projCinematic ? zDepth : z,
				intensity: currentState.postProcessing.particles,
				type: currentState.postProcessing.particleType,
				size: currentState.postProcessing.particleSize ?? 1,
			},
		);
		if (particlesHadContent) hasContent = true;
	}

	// Draw Shapes — the per-shape work lives in pure modules: shapeWiggle, moveTransformPreview,
	// renderTextShape, renderPathShape. This loop only orchestrates them.
	const pathParams: PathShapeParams = {
		isPixelArt,
		pSize,
		pixelArtSize: currentState.postProcessing.pixelArtSize,
		layerRenderModes: currentState.layerRenderModes,
		layerGradParams: currentState.layerGradParams,
		layer: rc.drawnByZ?.get(z) ?? shapes,
		w,
		h,
	};
	const wiggleOn = fxEnabled && currentState.postProcessingEnabled.wiggle;
	const isMovePreview = isMoving && !currentState.moveAllLayers;
	if (isMovePreview && z === activeZ) pathParams.moved = s => moveTransformPreview(s, rc.transformState);
	// A gradient over the whole layer: its light, and while the layer is moved, with the shapes where they will stay.
	let previews: Map<Shape, Shape> | null = null;
	if (currentState.layerRenderModes?.[layerIndex] === 'grad' && currentState.layerGradParams?.[layerIndex]?.whole) {
		if (isMovePreview && z === activeZ) previews = new Map(shapes.map(s => [s, moveTransformPreview(s, rc.transformState)]));
		pathParams.light = layerLight(previews ? [...previews.values()] : rc.drawnByZ?.get(z) ?? shapes, currentState.layerGradParams[layerIndex], project);
	}
	// «Tinta viva» (livingInkFrame.ts): an Ink stroke is painted with its moving outline. Off, nothing below runs.
	const ink = fxEnabled && currentState.postProcessingEnabled.livingInk
		? inkFrameOf(currentState, rc.accumulatedHandheldTimeRef.current, rc.exportFrame)
		: null;
	const activeLayerZ = currentState.currentLayerIndex * -BASE_DEPTH_STEP;
	// While CINEMA's camera moves, the layer's picture (movingPictures.ts), if nothing in it moves by itself. Over particles, only
	// what is laid on top of them; a gradient follows the screen, not the layer, so a view that turns paints it again. What is
	// outside the Formato gate (gateBackdrop.ts) has pictures of its own.
	const isPicture = rc.movingPictures && isCinematic && project.isStraight && project.opacity >= 1 && !isPixelArt && !wiggleOn && !ink
		&& !(hasContent && shapes.some(s => s.isEraser || s.isDrawInside || s.isDrawBehind))
		&& !(currentState.layerRenderModes?.[layerIndex] === 'grad' && !isLocked3D && Math.abs(camRot) > 0.05);
	const pictureKey = rc.skipCinematicOverlays ? z + 1 : z;
	const opts = composeOptions(currentState, view, scale, layerAvgZ, isLocked3D || flatLocked);
	// In Safari its glow and its depth of field come from the picture too (softLayer.ts): blurred, the layer needs nothing else.
	const blurred = isPicture && !hasContent ? rc.movingPictures!.blur(offCtx, pictureKey, currentState, shapes, project, w, h, movingBlurs(opts)) : null;
	if (blurred === 'whole') return true;
	if (blurred === 'glow') opts.postProcessingEnabled.glow = false;
	const moved = isPicture ? rc.movingPictures!.draw(layerCtx, pictureKey, currentState, shapes, project, w, h, blurred === null) : null;
	const paintShape = (layerCtx: CanvasRenderingContext2D, shape: Shape) => {
		if (shape.points.length === 0) return;
		let wiggleX = 0, wiggleY = 0;
		if (wiggleOn) {
			shapeWiggle(shape.id, wiggleFrame, currentState.postProcessing.wiggle, S, isPixelArt, pSize, wiggle, shape.type === 'image');
			wiggleX = wiggle.x;
			wiggleY = wiggle.y;
		}

		// Transform Preview
		let currentPoints = shape.points;
		let previewShape = shape;
		if (isMovePreview && shape.zIndex === activeLayerZ) {
			previewShape = previews?.get(shape) ?? moveTransformPreview(shape, rc.transformState);
			currentPoints = previewShape.points;
		}

		if (shape.type === 'text' && shape.text) {
			const textHadContent = renderTextShape(
				layerCtx,
				previewShape,
				currentPoints[0],
				project.point,
				wiggleX,
				wiggleY,
				pathParams,
			);
			if (textHadContent) hasContent = true;
			return; // Sale del forEach callback al siguiente shape (NO cambia comportamiento)
		}

		// Imported picture: its corners projected like any point, painted in shape order; under a lens it bends
		// with the strokes (a mesh through the same projection).
		if (shape.type === 'image') {
			if (renderImageShape(layerCtx, shape, currentPoints.map(p => project.point(p.x, p.y)), currentState.images, wiggleX, wiggleY, { world: currentPoints, project: project.point })) hasContent = true;
			return;
		}

		const inkPoints = ink && shape.brushMode === 'ink' ? livingInkPoints(shape, ink, layerIndex, project.scale / S, project.into, w, h) : null;
		if (inkPoints) {
			if (renderPathShape(layerCtx, shape, inkPoints, project, wiggleX, wiggleY, pathParams, true, currentPoints)) hasContent = true;
			return;
		}

		if (renderPathShape(layerCtx, previewShape, currentPoints, project, wiggleX, wiggleY, pathParams, previewShape !== shape)) hasContent = true;
	};
	/** The stroke under the pen; true if it painted. */
	const paintLive = (layerCtx: CanvasRenderingContext2D, currentState: RenderContext['state'], layer = pathParams.layer): boolean => {
		const live = paintLiveBrush(layerCtx, currentPoints, currentState, z, rc.quickShapeHand, project, { ...pathParams, layer });
		if (live !== null || currentPoints.length === 0) return !!live;
		return renderLiveStroke(
			layerCtx,
			liveHole(currentPoints, currentState, z, rc.quickShapeHand),
			project.point,
			{
				tool: currentState.tool,
				palette: currentState.palette,
				currentColorIndex: currentState.currentColorIndex,
				isDrawBehind: currentState.isDrawBehind,
				isDrawInside: currentState.isDrawInside,
				mirror: mirrorOf(currentState),
				viewZoom,
			},
		);
	};
	// Override: skipLiveStroke=true (animation playback) skips it entirely
	const isLive = !rc.skipLiveStroke && isDrawing && z === activeZ;
	// «Bajo la línea»: the stroke goes in among the shapes, not over them. Where it would not be seen, the layer is as it was.
	const under = isLive ? underLineOf(currentState) : null;
	const isIn = !!under?.paint(layerCtx, { shapes, state: currentState, z, points: currentPoints, project, paint: paintShape, stroke: paintLive });
	if (isIn) hasContent = true;
	else if (base?.ready) {
		base.drawTo(layerCtx);
		hasContent = base.inked;
	} else if (moved !== null) {
		if (moved) hasContent = true;
	} else paintShapeRun(layerCtx, shapes, paintShape);
	if (!isIn) base?.keep(layerCtx.canvas, hasContent);
	if (isLive && !under && paintLive(layerCtx, currentState)) hasContent = true;

	if (hasContent) {
		// Per-layer composition
		// Caller-side prep of pixelCanvas (was ensureCanvas inline in v2.7.1)
		const pSizeForCompose = Math.max(2, currentState.postProcessing.pixelArtSize || 4) * S;
		const pixelCanvas = isPixelArt
			? ensureCanvas(rc.pixelCanvasRef, Math.ceil(w / pSizeForCompose), Math.ceil(h / pSizeForCompose))
			: null;

		const helperCanvas = rc.helperCanvasRef.current!;
		if (whole) {
			const ctx = helperCanvas.getContext('2d')!;
			ctx.globalAlpha = layerCtx.globalAlpha;   // the cells come back with the alpha they would have over the layer itself
			opts.pixelOut = { ctx, w: whole.grid.cols * whole.cell, h: whole.grid.rows * whole.cell };
		}
		if (pixelBatch && pixelCanvas) {
			// Pixel art of the whole frame read at once (pixelArtBatch.ts): the layer is queued, and finished after the last one.
			composeLayerStart(layerCtx, opts);
			pixelBatch.add(layerCtx, w, h, pixelCanvas,
				{ depth: opts.postProcessing.pixelArtDepth ?? 4, dither: opts.postProcessing.pixelArtDither ?? 0, palette: opts.palette, out: opts.pixelOut },
				() => composeLayerEnd(offCtx, helperCanvas, opts));
		} else {
			composeLayer(layerCtx, offCtx, helperCanvas, pixelCanvas, opts);
		}
	}
	return hasContent;
}
