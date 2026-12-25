import { createDrawSnapshotSession, type DrawSnapshotSession } from './drawSnapshot';
import type { AnimationExportRenderOptions } from './animationExportRender';
import type { DrawFormat, ExportBackground } from '../../../types/strataTypes';
import { frameInView, type Rect } from '../../../utils/formatFrame';
import { cellFor, cellScale, type PixelGrid } from '../../../utils/pixelGrid';

/**
 * DRAW PNG of the format frame: exactly the frame at width × height px, with the LIVE projection —
 * the camera of the active layer travels in options.camera/state, so the other layers keep the parallax seen on
 * screen (WYSIWYG at export time).
 *
 * `format.rect` is in layer 0's plane: it is taken to the active layer's plane through the same camera
 * (frameInView), so the frame always crops the same region of layer 0. That plane has DRAW scale 1, so it is the
 * canvas at zoom 1 with the pan that puts its corner at (0, 0), re-drawn at renderScale S = width / rect.w — the
 * same recipe as renderDior (diorRender.ts). The logical size carries half a pixel more so the physical raster,
 * truncated by the canvas, is exactly W × H.
 */
export const renderFormatSnapshot = (
	options: AnimationExportRenderOptions,
	format: DrawFormat,
	width: number,
	height: number,
	background: ExportBackground,
): HTMLCanvasElement => renderRectSnapshot(options, frameInView(format, options.camera.z, options.state.isAnimationMode), width, height, background);

/** Any rectangle of the active layer's plane (the frame through frameInView, or «Dibujo completo»'s box). */
export const renderRectSnapshot = (
	options: AnimationExportRenderOptions,
	r: Rect,
	width: number,
	height: number,
	background: ExportBackground,
): HTMLCanvasElement => createRectSession(options, r, width, height, background).render();

/** The same rectangle rendered many times into the same canvases (timelapse). */
export const createRectSession = (
	options: AnimationExportRenderOptions,
	r: Rect,
	width: number,
	height: number,
	background: ExportBackground,
): DrawSnapshotSession => {
	const S = width / r.w;
	const w = (width + 0.5) / S;
	const h = (height + 0.5) / S;
	return createDrawSnapshotSession({
		...options,
		w, h,
		state: { ...options.state, drawingZoom: 1, drawingPan: { x: -w / 2 - r.x, y: -h / 2 - r.y } },
	}, S, background);
};

/**
 * The frame in Plana with pixel art, always on the paper. Not the recipe above: at zoom 1 the drawing would change size and
 * the cells, which are screen pixels, would not. Here the live canvas, which is the frame, is drawn again with its own zoom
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
