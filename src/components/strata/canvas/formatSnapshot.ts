import { createDrawSnapshotSession, type DrawSnapshotSession } from './drawSnapshot';
import type { AnimationExportRenderOptions } from './animationExportRender';
import type { DrawFormat, ExportBackground } from '../../../types/strataTypes';
import { drawnRect, frameInView, type Rect } from '../../../utils/formatFrame';
import { cellFor, cellScale, type PixelGrid } from '../../../utils/pixelGrid';

/**
 * DRAW PNG of the format frame: exactly the frame at width × height px, with the LIVE projection —
 * the camera of the active layer travels in options.camera/state, so the other layers keep the parallax seen on
 * screen (WYSIWYG at export time).
 *
 * `format.rect` is in layer 0's plane: it is taken to the active layer's plane through the same camera
 * (frameInView), so the frame always crops the same region of layer 0. That plane has DRAW scale 1, so it is the
 * canvas with the pan that puts its corner at (0, 0) (drawnRect), the same recipe as renderDior (diorRender.ts).
 *
 * `zoom`: the view's, in Plana, whose FX are measured in screen pixels. At zoom 1 a frame seen at ×2 was half as large
 * on the render's «screen», and its Resplandor came out twice as wide against the drawing.
 */
export const renderFormatSnapshot = (
	options: AnimationExportRenderOptions,
	format: DrawFormat,
	width: number,
	height: number,
	background: ExportBackground,
	zoom?: number,
): HTMLCanvasElement => renderRectSnapshot(options, frameInView(format, options.camera.z, options.state.isAnimationMode), width, height, background, zoom);

/** Any rectangle of the active layer's plane (the frame through frameInView, or «Dibujo completo»'s box). */
export const renderRectSnapshot = (
	options: AnimationExportRenderOptions,
	r: Rect,
	width: number,
	height: number,
	background: ExportBackground,
	zoom?: number,
): HTMLCanvasElement => createRectSession(options, r, width, height, background, zoom).render();

/** The same rectangle rendered many times into the same canvases (timelapse). */
export const createRectSession = (
	options: AnimationExportRenderOptions,
	r: Rect,
	width: number,
	height: number,
	background: ExportBackground,
	zoom?: number,
): DrawSnapshotSession => {
	const { scale, w, h, ...view } = drawnRect(r, width, height, zoom);
	return createDrawSnapshotSession({
		...options,
		w, h,
		state: { ...options.state, drawingZoom: view.zoom, drawingPan: view.pan },
	}, scale, background);
};

/**
 * The frame in Plana with pixel art, always on the paper. Not the recipe above: its canvas is a fraction of a pixel off
 * the live one, and so would the cells be. Here the live canvas, which is the frame, is drawn again with its own zoom
 * and pan, so the same cells fall on the same places, each of them `cell` whole px (utils/pixelGrid.ts). If they do not
 * add up to width × height the finished picture is resized, never cell by cell: some would come out wider than others.
 */
export const renderPixelFrame = (
	options: AnimationExportRenderOptions,
	grid: PixelGrid,
	width: number,
	height: number,
): HTMLCanvasElement => {
	const cell = cellFor(grid, width, height);
	const session = createDrawSnapshotSession(options, cellScale(grid, cell, options), 'paper', { grid, cell });
	const out = document.createElement('canvas');
	out.width = width;
	out.height = height;
	const ctx = out.getContext('2d', { alpha: false })!;
	ctx.imageSmoothingQuality = 'low';   // two neighbours at most: a finer filter would blend further into the cells
	ctx.drawImage(session.render(), 0, 0, grid.cols * cell, grid.rows * cell, 0, 0, width, height);
	session.release();
	return out;
};
