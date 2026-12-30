import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';
import { TYPE } from '../../../design-system/tokens';
import { drawnLook } from './drawnLook';

type Point2D = { x: number; y: number };

/** The box of one layer, and the light on the layer just chosen (viewport/LayerFlash.tsx). «Todas las capas» is purple. */
export const GIZMO_BLUE = '#3b82f6';
const PURPLE = 'rgb(154, 15, 249)';

export type GizmoHandles = {
	tl: Point2D;
	tr: Point2D;
	br: Point2D;
	bl: Point2D;
	rotate: Point2D;
	center: Point2D;
	// Mid-side handles for non-uniform (squash & stretch) scaling: top / bottom /
	// left / right edge midpoints. Optional so StrataCanvas's inline ref type stays
	// structurally compatible without edits; drawGizmo always populates them.
	mt?: Point2D;
	mb?: Point2D;
	ml?: Point2D;
	mr?: Point2D;
};

type TransformState = {
	layerBB: { minX: number; minY: number; maxX: number; maxY: number; cx: number; cy: number } | null;
	isActive: boolean;
	currentTransform: { x: number; y: number; scale: number; rotation: number; scaleX?: number; scaleY?: number };
	centerX: number;
	centerY: number;
	sceneLabel?: string;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Height (px) the TopBar and the bottom bar take from the canvas, each with its margin. */
const UI_BAND = 72;

/** Where the top middle of the buttons goes. While the box is being dragged, they are not there. */
const placeButtons = (el: HTMLDivElement, { x, y }: Point2D, isDragged: boolean) => {
	el.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`;
	el.style.opacity = isDragged ? '0' : '1';
	el.style.pointerEvents = isDragged ? 'none' : 'auto';
};

/** The scene's label over the top left corner of its box, never outside the part of the canvas the bars leave free. */
const drawSceneLabel = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) => {
	const height = 22;
	ctx.save();
	ctx.font = `600 11px ${TYPE.controlLabel.family}`;
	const width = ctx.measureText(text).width + 20;
	const left = clamp(x, 16, w - width - 16);
	const top = clamp(y - height - 12, UI_BAND, h - UI_BAND - height);
	ctx.fillStyle = PURPLE;
	ctx.beginPath();
	ctx.roundRect(left, top, width, height, height / 2);
	ctx.fill();
	ctx.fillStyle = '#ffffff';
	ctx.textBaseline = 'middle';
	ctx.fillText(text, left + 10, top + height / 2 + 0.5);
	ctx.restore();
};

/**
 * Draws the transform gizmo (bounding box, corner handles, rotate handle)
 * when the move tool is active and a layer is selected. Also positions or
 * hides the flip buttons DOM overlay.
 *
 * SIDE EFFECTS:
 * - Mutates ctx state (transform, lineWidth, strokeStyle, fillStyle)
 * - Mutates flipButtonsEl.style (transform, opacity, pointerEvents)
 *
 * RETURN VALUE — semantically meaningful:
 * - Returns the new handles object when the gizmo is shown. The caller
 *   should assign this to transformHandlesRef.current so pointer handlers
 *   can hit-test against the screen-space handle positions in subsequent
 *   frames.
 * - Returns null when the gate fails (mode != drawing, tool != move, or
 *   no layerBB). The caller assigns null to the ref, which pointer
 *   handlers treat as "no gizmo present" via `if (handles)` checks.
 * - ALSO returns the handles, without drawing anything, when the layer is
 *   deselected (isLayerSelected === false). Non-null therefore does NOT
 *   imply "visible" — see the comment at that early return for why, and
 *   for what callers must do about it.
 *
 * The gate runs INSIDE this function (early return), so the caller does
 * not need to wrap the call in a conditional.
 *
 * @param ctx                 Canvas 2D context
 * @param w                   Canvas width
 * @param h                   Canvas height
 * @param mode                Current app mode ('drawing' | 'cinematic')
 * @param tool                Current tool
 * @param transformState      transformRef.current
 * @param currentLayerIndex   For activeZ calc
 * @param drawingZoom         For screen-space projection
 * @param drawingPan          For screen-space projection
 * @param cameraZ             currentCamera.z (post-quantize)
 * @param flipButtonsEl       flipButtonsRef.current (HTMLDivElement | null)
 * @param baseDepthStep       BASE_DEPTH_STEP (from StrataContext)
 * @returns                   GizmoHandles when shown, null when hidden
 */
export const drawGizmo = (
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	mode: string,
	tool: string,
	transformState: TransformState,
	currentLayerIndex: number,
	drawingZoom: number,
	drawingPan: { x: number; y: number } | null | undefined,
	cameraZ: number,
	flipButtonsEl: HTMLDivElement | null,
	baseDepthStep: number,
	isLayerSelected: boolean = true,
): GizmoHandles | null => {
	if (!(mode === 'drawing' && tool === 'move' && transformState.layerBB)) {
		// Hide flip buttons when gizmo is not visible
		if (flipButtonsEl) {
			flipButtonsEl.style.opacity = '0';
			flipButtonsEl.style.pointerEvents = 'none';
		}
		return null;
	}

	const tr = transformState;
	const bb = tr.layerBB!;
	const t = tr.isActive ? tr.currentTransform : { x: 0, y: 0, scale: 1, rotation: 0 };
	const cx = tr.centerX;
	const cy = tr.centerY;
	const sin = Math.sin(t.rotation);
	const cos = Math.cos(t.rotation);
	// Non-uniform (squash & stretch) live preview: mirror the reducer so the gizmo box
	// follows a side-handle deformation while dragging. Uniform / no scaleXY → scX===scY===scale.
	const tNonUniform = (t.scaleX !== undefined || t.scaleY !== undefined);
	const scX = tNonUniform ? Math.max(0.01, t.scaleX ?? t.scale) : t.scale;
	const scY = tNonUniform ? Math.max(0.01, t.scaleY ?? t.scale) : t.scale;

	const activeZ = currentLayerIndex * -baseDepthStep;
	const dDraw = activeZ - cameraZ;
	const sDraw = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + dDraw);

	const project = (wx: number, wy: number) => {
		// World Transform
		const ox = wx - cx;
		const oy = wy - cy;
		const rx = (ox * cos - oy * sin) * scX;
		const ry = (ox * sin + oy * cos) * scY;
		const finalX = rx + cx + t.x;
		const finalY = ry + cy + t.y;

		// Screen Projection (Drawing Mode)
		const sx = finalX * sDraw;
		const sy = finalY * sDraw;
		const screenX = (w/2) + (sx * (drawingZoom || 1)) + (drawingPan?.x || 0);
		const screenY = (h/2) + (sy * (drawingZoom || 1)) + (drawingPan?.y || 0);
		return { x: screenX, y: screenY };
	};

	const pTL = project(bb.minX, bb.minY);
	const pTR = project(bb.maxX, bb.minY);
	const pBR = project(bb.maxX, bb.maxY);
	const pBL = project(bb.minX, bb.maxY);

	// Mid-side handles (squash & stretch) — centered on each edge of the bbox.
	const pMT = project(bb.cx, bb.minY); // top mid
	const pMB = project(bb.cx, bb.maxY);
	const pML = project(bb.minX, bb.cy);
	const pMR = project(bb.maxX, bb.cy);

	// Rotate handle above top edge
	// Project unrotated top-mid point, but moved up in unrotated Y
	// Actually, simpler: take projected TL and TR, find midpoint, then extend perpendicular.
	// OR project a point that is (cx, minY - offset) in LOCAL space.
	// Let's do Local Space projection logic properly.
	// Point in Local Space: (0, -offset) relative to (0,0) center? No.
	// Relative to center (cx, cy):
	// Top Edge Mid: (0, minY - cy).
	// Handle: (0, minY - cy - offset).

	const offset = 120 / sDraw / (drawingZoom || 1); // constant screen size offset
	const pRot = project(cx, bb.minY - offset);
	const pCenter = project(bb.cx, bb.cy);

	// Compute handles (returned so caller can update its ref). Side handles on every layer,
	// pure-text ones included: text stretches with the layer (they were hidden
	// on pure-text layers before, when the reducer dropped a stretch of text).
	const handles: GizmoHandles = {
		tl: pTL, tr: pTR, br: pBR, bl: pBL,
		rotate: pRot, center: pCenter,
		mt: pMT, mb: pMB, ml: pML, mr: pMR,
	};

	// Deselected: the box is COMPUTED but not DRAWN, and the flip/center buttons go
	// with it (they act on "the selected layer" — showing them with nothing selected
	// would misname what they'd touch).
	//
	// Returning the handles anyway is deliberate and load-bearing: the Move pointerdown
	// needs them to run isPointInsideGizmoBox and tell "clicked on the layer, reselect"
	// from "clicked in empty space, stay deselected". Returning null here would make
	// that test impossible and strand the user with no way back onto the canvas.
	//
	// CONSEQUENCE for every caller: a non-null transformHandlesRef NO LONGER means the
	// gizmo is visible. Handle hit-tests must be gated on selection separately — an
	// invisible rotate handle must not be grabbable.
	if (!isLayerSelected) {
		if (flipButtonsEl) {
			flipButtonsEl.style.opacity = '0';
			flipButtonsEl.style.pointerEvents = 'none';
		}
		return handles;
	}

	const look = drawnLook(), under = { x: (pBL.x + pBR.x) / 2, y: (pBL.y + pBR.y) / 2 };
	if (look) {
		look.box(ctx, w, h, [pTL, pTR, pBR, pBL], [pMT, pMB, pML, pMR], pRot, tr.sceneLabel);
		if (flipButtonsEl) placeButtons(flipButtonsEl, look.keysAt(under, w, h), tr.isActive);
		return handles;
	}

	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.lineWidth = 2;
	// «Todas las capas»: purple and labelled, so the whole scene is never moved believing it is one layer.
	const color = tr.sceneLabel ? PURPLE : GIZMO_BLUE;
	ctx.strokeStyle = color;
	ctx.beginPath();
	ctx.moveTo(pTL.x, pTL.y);
	ctx.lineTo(pTR.x, pTR.y);
	ctx.lineTo(pBR.x, pBR.y);
	ctx.lineTo(pBL.x, pBL.y);
	ctx.closePath();
	ctx.stroke();

	const topMid = { x: (pTL.x+pTR.x)/2, y: (pTL.y+pTR.y)/2 };
	ctx.beginPath();
	ctx.moveTo(topMid.x, topMid.y);
	ctx.lineTo(pRot.x, pRot.y);
	ctx.stroke();

	ctx.fillStyle = '#ffffff';
	ctx.lineWidth = 1.5;
	const drawHandle = (p: {x:number,y:number}, type: string) => {
		ctx.beginPath();
		ctx.arc(p.x, p.y, type === 'rotate' ? 5 : 6, 0, Math.PI*2);
		ctx.fill();
		ctx.stroke();
	};

	// Mid-side bars (squash & stretch). A thin rounded pill whose long axis runs
	// ALONG the adjacent box edge — reads as "stretch this axis" and follows the box
	// rotation (angle derived from the projected corners). Same white fill + blue
	// border as the corner handles; only the shape differs.
	const drawBar = (p: {x:number,y:number}, angle: number) => {
		const long = 14, thick = 4, r = thick / 2;
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.rotate(angle);
		const x = -long / 2, y = -thick / 2;
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + long, y, x + long, y + thick, r);
		ctx.arcTo(x + long, y + thick, x, y + thick, r);
		ctx.arcTo(x, y + thick, x, y, r);
		ctx.arcTo(x, y, x + long, y, r);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	};

	drawHandle(pTL, 'scale');
	drawHandle(pTR, 'scale');
	drawHandle(pBR, 'scale');
	drawHandle(pBL, 'scale');
	// Mid-side bars — long axis along the adjacent edge (follows box rotation).
	const topAngle = Math.atan2(pTR.y - pTL.y, pTR.x - pTL.x);  // top/bottom edge direction
	const leftAngle = Math.atan2(pBL.y - pTL.y, pBL.x - pTL.x); // left/right edge direction
	drawBar(pMT, topAngle);   // horizontal bar (when unrotated) → vertical stretch
	drawBar(pMB, topAngle);
	drawBar(pML, leftAngle);  // vertical bar (when unrotated) → horizontal stretch
	drawBar(pMR, leftAngle);
	ctx.fillStyle = color;
	drawHandle(pRot, 'rotate');
	if (tr.sceneLabel) drawSceneLabel(ctx, tr.sceneLabel, Math.min(pTL.x, pTR.x, pBR.x, pBL.x), Math.min(pTL.y, pTR.y, pBR.y, pBL.y), w, h);

	if (flipButtonsEl) {
		// A scene is often larger than the screen: its buttons stay at hand, over the bottom bar.
		if (tr.sceneLabel) {
			const y = clamp(under.y, UI_BAND, h - UI_BAND - 40);
			under.x = y === under.y ? clamp(under.x, 64, w - 64) : w / 2; // centred, clear of the palette
			under.y = y;
		}
		placeButtons(flipButtonsEl, { x: under.x, y: under.y + 16 }, tr.isActive);
	}

	return handles;
};
