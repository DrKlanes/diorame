// QuickShape on the canvas (docs/quickshape-investigacion.md §2.2–2.3, §3.1): a stroke of Brush, Blob or
// the eraser held still at its end becomes a straight line, a rectangle or an ellipse, and while still held it can be
// adjusted. The eraser takes what Blob takes, closed shapes: a clean window cut in the layer;
// with a stroke, what Brush takes.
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
//
// Perfect form and Esc (third GO, same pattern as the timer): while snapped, Shift held (or the «Forma
// perfecta» switch) shows the shape perfect — square, circle, line at 15° — on top of the adjustment, and Esc gives
// the stroke back as drawn. Both rewrite currentPointsRef from a key event (canvas/strokeKeyHandler.ts).
//
// Tap after the release: the release of a snapped shape that did not come out perfect keeps its perfect
// form ready (`perfectAfter`), and a one-finger tap within QUICKSHAPE_TAP_PERFECT_MS — the finger micro-stroke the
// app already discarded — makes the committed shape perfect (PERFECT_QUICKSHAPE). A finger during the Pencil stroke
// cannot do it: on iPad, WebKit delivers no touch while the Pencil is on the screen (measured on Safari and Chrome).
import type { CanvasHandlerEnv } from './handlerEnv';
import type { AppState, Point } from '../../../types/strataTypes';
import { buildStrokeShapes } from './commitStroke';
import { noteForm, withHand } from './drawnHand';
import { penOf } from '../../../utils/eraserStroke';
import { onceEach } from '../../../utils/closedSmoothing';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { brushSmoothingFor } from '../../../utils/strokeSmoothing';
import { organicWiggle } from './pointerMath';
import { recognizeQuickShape, quickShapeOutline, adjustQuickShape, perfectQuickShape, type QuickShape } from '../../../utils/quickShape';
import { QUICKSHAPE_PAUSE_MS, QUICKSHAPE_STILL_RADIUS_PX, QUICKSHAPE_TAP_PERFECT_MS } from '../../../constants/quickShape';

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
	/** Shift is held (key events, and every pointermove's own shiftKey). A key state: it outlives the stroke. */
	shift: boolean;
	/** Esc gave this stroke back as drawn: no snap again until the next stroke. */
	cancelled: boolean;
	/**
	 * Set by the release of a snapped shape that is not perfect yet, for a tap right after: when, the perfect form's
	 * points, the hand's before them, the state and plane they are built with, and the ids of the shapes committed. Outlives the stroke.
	 * Built into shapes only when the tap comes (building takes ids from crypto.randomUUID).
	 */
	perfectAfter: { at: number; points: Point[]; hand: Point[]; state: AppState; z: number; ids: string[] } | null;
};

export const createQuickShapeGesture = (): QuickShapeGesture => ({ timer: null, anchor: null, pxPerWorld: 1, pointer: null, hand: null, shape: null, grab: null, organicPhase: 0, shift: false, cancelled: false, perfectAfter: null });

export const clearQuickShape = (qs: QuickShapeGesture): void => {
	if (qs.timer !== null) clearTimeout(qs.timer);
	qs.timer = null;
	qs.anchor = null;
	qs.pointer = null;
	qs.hand = null;
	qs.shape = null;
	qs.grab = null;
	qs.cancelled = false;
};

const quickShapeApplies = (state: AppState) =>
	state.quickShapeEnabled && state.mode === 'drawing' && (state.tool === 'brush' || state.tool === 'blob' || state.tool === 'eraser');

/**
 * The shape as shown now: the snap, adjusted by the pointer's displacement, and perfect while Shift or the switch
 * says so. Until a pointermove replaces it, `pointer` IS `grab` (the same object): the snap is shown as it was
 * recognized, not run through the adjustment.
 */
const currentShape = (qs: QuickShapeGesture, state: AppState): QuickShape => {
	const shape = qs.pointer && qs.grab && qs.pointer !== qs.grab ? adjustQuickShape(qs.shape!, qs.grab, qs.pointer) : qs.shape!;
	return qs.shift || state.quickShapePerfect ? perfectQuickShape(shape) : shape;
};

const showShape = (env: CanvasHandlerEnv): void => {
	const qs = env.quickShapeRef.current;
	env.currentPointsRef.current = quickShapeStroke(currentShape(qs, env.state), qs.hand!, env.state, qs.organicPhase);
};

/** The live stroke of a recognized shape: what currentPointsRef shows and what pointerup commits. */
export const quickShapeStroke = (shape: QuickShape, hand: Point[], of: Pick<AppState, 'tool' | 'brushMode' | 'currentBrushThickness' | 'isOrganicMode'> & Partial<Pick<AppState, 'eraser'>>, organicPhase: number): Point[] => {
	const state = penOf(of);
	if (state.tool === 'brush') {
		// Under Ink's and Uniform's segment length, so neither densify inserts anything: no pillow (§1.3).
		const step = 0.95 * Math.max(state.currentBrushThickness / 5, 1.5);
		const tapered = state.brushMode === 'tapered';
		// Tapered keeps its calligraphic loop with the seam where the hand started; Ink and Uniform close on the
		// middle of a side (§1.4). All run one segment on past their own start, to cover the seam. Tapered did it because a spine
		// whose ends meet was painted as a tap; that is no longer so (`isTap`, utils/brushTap.ts), but its loops keep their shape.
		const outline = quickShapeOutline(shape, { step, seam: tapered ? 'start' : 'flat', overlap: step });
		return noteForm(outline, outline, organicPhase);
	}
	// Blob and the eraser: spaced like the hand's samples, so that smoothing (Chaikin, in commitStroke) rounds the corners as
	// it rounds a drawn blob's, and the organic tremor runs at the same rate.
	let len = 0;
	for (let i = 1; i < hand.length; i++) len += Math.hypot(hand[i].x - hand[i - 1].x, hand[i].y - hand[i - 1].y);
	const spacing = Math.min(12, Math.max(3, len / Math.max(1, hand.length - 1)));
	const clean = quickShapeOutline(shape, { step: spacing, seam: 'flat', overlap: 0, twice: NEW_INTERFACE });
	if (!state.isOrganicMode) return noteForm(clean, clean, organicPhase);
	// Organic / fluid: the outline is fed through the hand's own tremor, sample by sample (handlePointerMove),
	// from the phase of the snap — the same tremor on every adjusted frame, so it does not boil while dragging.
	const outline = onceEach(clean), out: Point[] = [outline[0]], phases = [organicPhase];
	let phase = organicPhase;
	for (let i = 1; i < outline.length; i++) {
		const last = out[out.length - 1];
		const w = organicWiggle(phase, outline[i].x, outline[i].y, last);
		phase = w.phase;
		const isOne = Math.hypot(w.finalX - last.x, w.finalY - last.y) > 3;
		phases.push(isOne ? phase : -1);
		if (isOne) out.push({ x: w.finalX, y: w.finalY, pressure: 0.5 });
	}
	return noteForm(out, clean, phases);
};

/** The timer fired: the pointer has been still for QUICKSHAPE_PAUSE_MS. Recognize, and show the shape. */
const snapQuickShape = (env: CanvasHandlerEnv): void => {
	const { state, quickShapeRef, currentPointsRef, isDrawingRef, gestureRef, organicPhaseRef } = env;
	const qs = quickShapeRef.current;
	qs.timer = null;
	if (!isDrawingRef.current || gestureRef.current.isPinching || qs.hand || qs.cancelled || !quickShapeApplies(state)) return;
	const hand = currentPointsRef.current;
	const { tool } = penOf(state), shape = recognizeQuickShape(hand, { pxPerWorld: qs.pxPerWorld, closedOnly: tool !== 'brush', singleLoop: tool === 'eraser' });
	if (!shape) return;
	qs.hand = hand;
	qs.shape = shape;
	qs.grab = qs.pointer ?? hand[hand.length - 1];
	qs.organicPhase = organicPhaseRef.current;
	showShape(env);
};

/** Shift pressed or released. While snapped, the shape is shown again, perfect or free, with no pointer move. */
export const setQuickShapeShift = (env: CanvasHandlerEnv, held: boolean): void => {
	const qs = env.quickShapeRef.current;
	if (qs.shift === held) return;
	qs.shift = held;
	if (qs.hand && qs.shape && env.isDrawingRef.current && quickShapeApplies(env.state)) showShape(env);
};

/**
 * Esc while snapped: the stroke goes back to the samples drawn by hand, as they were at the snap, and carries on as
 * a hand stroke from wherever the pointer goes next; this stroke does not snap again. False when nothing was snapped.
 */
export const cancelQuickShape = (env: CanvasHandlerEnv): boolean => {
	const qs = env.quickShapeRef.current;
	if (!qs.hand || !env.isDrawingRef.current) return false;
	env.currentPointsRef.current = qs.hand;
	if (qs.timer !== null) clearTimeout(qs.timer);
	qs.timer = null;
	qs.hand = null;
	qs.shape = null;
	qs.grab = null;
	qs.cancelled = true;
	return true;
};

/**
 * handlePointerMove, DRAW, a stroke of Brush, Blob or the eraser in progress. Snapped: edit the shape and return true (the
 * caller adds no sample). Otherwise: re-arm the timer when the pointer leaves the stillness radius, return false.
 */
export const trackQuickShape = (env: CanvasHandlerEnv, clientX: number, clientY: number, worldX: number, worldY: number, pxPerWorld: number, shiftKey = false): boolean => {
	const { state, quickShapeRef } = env;
	if (!quickShapeApplies(state)) return false;
	const qs = quickShapeRef.current;
	qs.pointer = { x: worldX, y: worldY };
	qs.shift = shiftKey;
	if (qs.hand && qs.shape && qs.grab) {
		showShape(env);
		return true;
	}
	if (qs.cancelled) return false;
	if (qs.anchor && Math.hypot(clientX - qs.anchor.x, clientY - qs.anchor.y) <= QUICKSHAPE_STILL_RADIUS_PX) return false;
	qs.anchor = { x: clientX, y: clientY };
	qs.pxPerWorld = pxPerWorld;
	if (qs.timer !== null) clearTimeout(qs.timer);
	qs.timer = setTimeout(() => snapQuickShape(env), QUICKSHAPE_PAUSE_MS);
	return false;
};

/** handlePointerUp, before the state dies: the points of the shape's perfect form, or null (not snapped, or already perfect). */
export const quickShapePerfectStroke = (env: CanvasHandlerEnv): Point[] | null => {
	const qs = env.quickShapeRef.current;
	if (!qs.hand || !qs.shape || qs.shift || env.state.quickShapePerfect || !quickShapeApplies(env.state)) return null;
	const shape = qs.pointer && qs.grab && qs.pointer !== qs.grab ? adjustQuickShape(qs.shape, qs.grab, qs.pointer) : qs.shape;
	return quickShapeStroke(perfectQuickShape(shape), qs.hand, env.state, qs.organicPhase);
};

/** A finger micro-stroke (a tap) was discarded: if a shape was released just before, make it perfect. Once per release. */
export const tapQuickShapePerfect = (env: CanvasHandlerEnv): void => {
	const qs = env.quickShapeRef.current;
	const pending = qs.perfectAfter;
	qs.perfectAfter = null;
	if (!pending || Date.now() - pending.at > QUICKSHAPE_TAP_PERFECT_MS) return;
	const { points, state, z } = pending, { shapeOriginal, shapeMirrored } = withHand(buildStrokeShapes(points, state, z, brushSmoothingFor(state, z, pending.hand)), points, state, z);
	const built = shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal];
	env.dispatch({ type: 'PERFECT_QUICKSHAPE', payload: pending.ids.map((id, i) => ({ ...built[i], id })).filter(s => s.points) });
};
