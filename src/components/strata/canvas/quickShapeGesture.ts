// QuickShape on the canvas (v3.26.110, docs/quickshape-investigacion.md §2.2–2.3, §3.1): a stroke of Brush or Blob
// held still at its end becomes a straight line, a rectangle or an ellipse, and while still held it can be adjusted.
//
// A held mouse sends no pointermove, so stillness needs a timer: every pointermove that leaves a small radius
// around where the pointer stopped re-arms it, and when it fires the samples are recognized (utils/quickShape.ts)
// and currentPointsRef is REPLACED by the clean geometry. That is the one writer of the live stroke outside a
// pointer event (GO of Moisés, 29 nov 2026): the render loop keeps reading the ref on its own schedule — a timer
// runs between frames, so a frame never sees half a write — and the preview, the symmetry and the idle guard pick
// the shape up with no change of their own.
//
// Once snapped, pointermove stops adding samples and edits the shape instead (second GO, same day): every move
// regenerates currentPointsRef from the shape as it snapped and the pointer's displacement since the snap
// (adjustQuickShape). The samples drawn by hand are kept as they were at the snap (`hand`): pointerup commits both
// (ADD_QUICKSHAPE: one undo gives the hand back). The state dies with the stroke: pointerdown, pointerup,
// resetGestureState and the 2/3-finger branch of the touch handlers clear it.
import type { CanvasHandlerEnv } from './handlerEnv';
import type { AppState, Point } from '../../../types/strataTypes';
import { organicWiggle } from './pointerMath';
import { recognizeQuickShape, quickShapeOutline, adjustQuickShape, type QuickShape } from '../../../utils/quickShape';
import { QUICKSHAPE_PAUSE_MS, QUICKSHAPE_STILL_RADIUS_PX } from '../../../constants/quickShape';

export type QuickShapeGesture = {
	timer: ReturnType<typeof setTimeout> | null;
	/** Where the pointer stopped (client px): the centre of the stillness radius. */
	anchor: { x: number; y: number } | null;
	/** CSS px per world unit on the active layer, as of the last re-arm. */
	pxPerWorld: number;
	/** The pointer's last position in world units (unwiggled): where the adjustment is measured from. */
	pointer: { x: number; y: number } | null;
	/** Set while snapped: the samples drawn by hand, as they were at the snap. */
	hand: Point[] | null;
	/** Set while snapped: the shape as it snapped, the pointer then (world), and the organic phase then. */
	shape: QuickShape | null;
	grab: { x: number; y: number } | null;
	organicPhase: number;
};

export const createQuickShapeGesture = (): QuickShapeGesture => ({ timer: null, anchor: null, pxPerWorld: 1, pointer: null, hand: null, shape: null, grab: null, organicPhase: 0 });

export const clearQuickShape = (qs: QuickShapeGesture): void => {
	if (qs.timer !== null) clearTimeout(qs.timer);
	qs.timer = null;
	qs.anchor = null;
	qs.pointer = null;
	qs.hand = null;
	qs.shape = null;
	qs.grab = null;
};

const quickShapeApplies = (state: AppState) =>
	state.quickShapeEnabled && state.mode === 'drawing' && (state.tool === 'brush' || state.tool === 'blob');

/** The live stroke of a recognized shape: what currentPointsRef shows and what pointerup commits. */
export const quickShapeStroke = (shape: QuickShape, hand: Point[], state: Pick<AppState, 'tool' | 'brushMode' | 'currentBrushThickness' | 'isOrganicMode'>, organicPhase: number): Point[] => {
	if (state.tool === 'brush') {
		// Under Ink's and Uniform's segment length, so neither densify inserts anything: no pillow (§1.3).
		const step = 0.95 * Math.max(state.currentBrushThickness / 5, 1.5);
		const tapered = state.brushMode === 'tapered';
		// Tapered keeps its calligraphic loop with the seam where the hand started; Ink and Uniform close on the
		// middle of a side (§1.4). All run one segment on past their own start: Ink and Uniform to cover the seam,
		// and Tapered because a spine whose ends meet (< 0.15) is painted as a TAP, a round dot (`isTaperedDot`,
		// renderPathShape.ts) — measured with tools/quickshape: a closed Tapered loop came out as a dot.
		return quickShapeOutline(shape, { step, seam: tapered ? 'start' : 'flat', overlap: step });
	}
	// Blob: spaced like the hand's samples, so that smoothing (Chaikin, in commitStroke) rounds the corners as
	// it rounds a drawn blob's, and the organic tremor runs at the same rate.
	let len = 0;
	for (let i = 1; i < hand.length; i++) len += Math.hypot(hand[i].x - hand[i - 1].x, hand[i].y - hand[i - 1].y);
	const spacing = Math.min(12, Math.max(3, len / Math.max(1, hand.length - 1)));
	const outline = quickShapeOutline(shape, { step: spacing, seam: 'flat', overlap: 0 });
	if (!state.isOrganicMode) return outline;
	// Organic / fluid: the outline is fed through the hand's own tremor, sample by sample (handlePointerMove),
	// from the phase of the snap — the same tremor on every adjusted frame, so it does not boil while dragging.
	const out: Point[] = [outline[0]];
	let phase = organicPhase;
	for (let i = 1; i < outline.length; i++) {
		const last = out[out.length - 1];
		const w = organicWiggle(phase, outline[i].x, outline[i].y, last);
		phase = w.phase;
		if (Math.hypot(w.finalX - last.x, w.finalY - last.y) > 3) out.push({ x: w.finalX, y: w.finalY, pressure: 0.5 });
	}
	return out;
};

/** The timer fired: the pointer has been still for QUICKSHAPE_PAUSE_MS. Recognize, and show the shape. */
const snapQuickShape = (env: CanvasHandlerEnv): void => {
	const { state, quickShapeRef, currentPointsRef, isDrawingRef, gestureRef, organicPhaseRef } = env;
	const qs = quickShapeRef.current;
	qs.timer = null;
	if (!isDrawingRef.current || gestureRef.current.isPinching || qs.hand || !quickShapeApplies(state)) return;
	const hand = currentPointsRef.current;
	const shape = recognizeQuickShape(hand, { pxPerWorld: qs.pxPerWorld, closedOnly: state.tool === 'blob' });
	if (!shape) return;
	currentPointsRef.current = quickShapeStroke(shape, hand, state, organicPhaseRef.current);
	qs.hand = hand;
	qs.shape = shape;
	qs.grab = qs.pointer ?? hand[hand.length - 1];
	qs.organicPhase = organicPhaseRef.current;
};

/**
 * handlePointerMove, DRAW, a stroke of Brush or Blob in progress. Snapped: edit the shape and return true (the
 * caller adds no sample). Otherwise: re-arm the timer when the pointer leaves the stillness radius, return false.
 */
export const trackQuickShape = (env: CanvasHandlerEnv, clientX: number, clientY: number, worldX: number, worldY: number, pxPerWorld: number): boolean => {
	const { state, quickShapeRef, currentPointsRef } = env;
	if (!quickShapeApplies(state)) return false;
	const qs = quickShapeRef.current;
	qs.pointer = { x: worldX, y: worldY };
	if (qs.hand && qs.shape && qs.grab) {
		currentPointsRef.current = quickShapeStroke(adjustQuickShape(qs.shape, qs.grab, qs.pointer), qs.hand, state, qs.organicPhase);
		return true;
	}
	if (qs.anchor && Math.hypot(clientX - qs.anchor.x, clientY - qs.anchor.y) <= QUICKSHAPE_STILL_RADIUS_PX) return false;
	qs.anchor = { x: clientX, y: clientY };
	qs.pxPerWorld = pxPerWorld;
	if (qs.timer !== null) clearTimeout(qs.timer);
	qs.timer = setTimeout(() => snapQuickShape(env), QUICKSHAPE_PAUSE_MS);
	return false;
};
