import type { AppState, CanvasPointerInput } from '../../../types/strataTypes';
import type { Action } from '../../../types/strataActions';
import type { CanvasHandlerEnv } from './handlerEnv';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { isMac } from '../../../utils/keyboardShortcuts';
import { isSeenInDraw } from '../../../state/soloLayer';
import { flashLayer } from '../../../utils/layerFlash';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { inkDistance } from './layerInk';
import { pickLayersAtPoint } from './pickLayerAtPoint';
import { getLayerBoundingBox } from './transformUtils';
import { computeMoveTransform, hitTestGizmo, isDragEngaged, isPointInsideGizmoBox, startTransformAt } from './moveGizmoInteraction';

/**
 * Touching the drawing to choose a layer, in DRAW. With the Move tool holding one layer, and from any other tool with Ctrl (Cmd).
 *
 *                          | a tap                                   | a drag
 *   a layer chosen         | on ink: its layer. On nothing: none     | moves the chosen one, wherever it begins; a handle does its own
 *   none chosen            | on ink: its layer                       | takes the layer under its start and moves it
 *   Ctrl, any other tool   | on ink: its layer                       | nothing
 *
 * A tap on ink takes the layer on top there; again in the same place, the one below it, and after the last the first. All of
 * it is decided on the release: until then a second finger may turn the press into an undo, a redo or a pinch, which leave the
 * layer and the selection as they were (dropLayerPress).
 */
export type LayerPress = {
	pointerId: number;
	pointerType: string;
	/** Where it began (client px), and when. */
	x: number;
	y: number;
	at: number;
	/** `drag` moves the chosen layer. `grab`: none is chosen; a drag takes the one it touches and goes on as `drag`. `pick`: Ctrl. */
	kind: 'drag' | 'grab' | 'pick';
	/** It went far enough not to be a tap. */
	moved: boolean;
	/** What a grab changed, to give it back if the gesture turns out to be another. */
	before: { layer: number; selected: boolean } | null;
};

/** The last tap: the layers under it, the one it chose and the drawing it saw. Another one there, with all of it the same, goes on down. */
type LayerCycle = Pick<AppState, 'shapes' | 'hiddenLayers' | 'isLayerSolo' | 'isAnimationMode' | 'drawingZoom' | 'drawingPan'> & { x: number; y: number; pile: number[]; at: number };
export type LayerTapState = { press: LayerPress | null; cycle: LayerCycle | null };

type Env = Pick<CanvasHandlerEnv, 'state' | 'dispatch' | 'dispatchNow' | 'canvasRef' | 'canvasRectRef' | 'layerTapRef' | 'transformRef' | 'transformHandlesRef' | 'drawingPointerTypeRef' | 'setIsDrawing'>;

/**
 * What each hand needs, in screen px: how far it goes before it drags, how far from a line it may land and still mean it, and
 * how near a second tap is the same place.
 */
const HAND = {
	mouse: { slop: 3, reach: 6, spot: 6 },
	pen: { slop: 6, reach: 8, spot: 12 },
	touch: { slop: 10, reach: 16, spot: 24 },
};
const handOf = (pointerType: string) => HAND[pointerType as keyof typeof HAND] ?? HAND.mouse;
/** Held this long (ms) it is no tap in a hurry: from there on any hand adjusts by the same 3 px. */
const HOLD_MS = 300;
/** The part of a handle one sees (screen px). Around it, up to its hit radius, a drag still takes the handle but a tap means the drawing. */
const KNOB_RADIUS = 22;

const slopOf = (press: LayerPress) => (Date.now() - press.at > HOLD_MS ? HAND.mouse.slop : handOf(press.pointerType).slop);
const isStillATap = (press: LayerPress, e: { clientX: number; clientY: number }, slop: number) =>
	!isDragEngaged(press, e.clientX, e.clientY, press.moved, slop);
const canvasRect = ({ canvasRef, canvasRectRef }: Env) => canvasRectRef.current || canvasRef.current!.getBoundingClientRect();

/** The dead zone of the drag in flight. A handle keeps its 3 px: there is no tap to tell it from. */
export const dragDeadZone = (press: LayerPress | null, mode: string) => (press && mode === 'move' ? slopOf(press) : HAND.mouse.slop);

/** Ctrl (Cmd on a Mac or an iPad with keyboard) and a click, with any tool but Move, where a plain tap already chooses. */
export const isPickClick = (e: CanvasPointerInput, state: AppState) =>
	state.tool !== 'move' && e.button === 0 && (isMac() ? !!e.metaKey : !!e.ctrlKey);

/** The layers one may mean by pointing there, as pickLayersAtPoint orders them: only those DRAW shows. */
function layersUnder(state: AppState, rect: DOMRect, press: LayerPress): number[] {
	const { drawingZoom: zoom, drawingPan: pan, currentLayerIndex } = state;
	// In animation, the frame on screen alone: going to a pinned background would take that frame out of sight.
	const isShown = (i: number) => isSeenInDraw(state, i) && (!state.isAnimationMode || i === currentLayerIndex);
	const frontToBack = Array.from({ length: state.totalLayers }, (_, i) => state.totalLayers - 1 - i).filter(isShown);
	const x = (press.x - rect.left - rect.width / 2 - pan.x) / zoom, y = (press.y - rect.top - rect.height / 2 - pan.y) / zoom;
	return pickLayersAtPoint(frontToBack, i => {
		const z = i * -BASE_DEPTH_STEP, r = scenePlaneScale(state, z);
		return inkDistance(state.shapes.filter(s => s.zIndex === z), state, { x: x / r, y: y / r }, zoom * r, handOf(press.pointerType).reach);
	});
}

/** The action that chooses a layer, or null if it is chosen already. Choosing never enters the history (state/layerNav.ts). */
const choose = (state: AppState, layer: number): Action | null => (layer !== state.currentLayerIndex
	? { type: 'SET_CURRENT_LAYER', payload: layer }
	: state.isLayerSelected ? null : { type: 'SET_LAYER_SELECTED', payload: true });

export const layerPress = (e: CanvasPointerInput, kind: LayerPress['kind']): LayerPress =>
	({ pointerId: e.pointerId, pointerType: e.pointerType, x: e.clientX, y: e.clientY, at: Date.now(), kind, moved: false, before: null });

/**
 * Whether a press of Move finds nothing chosen that one can see (the layer is deselected, hidden or empty) and so waits for the
 * release or for a drag. Not with a hidden or an empty layer and nothing to touch there: that one is the caller's.
 */
export function isGrab(env: Env, e: CanvasPointerInput): boolean {
	const { state, transformHandlesRef } = env;
	const isHidden = state.hiddenLayers.includes(state.currentLayerIndex);
	if (!isHidden && transformHandlesRef.current) {
		if (state.isLayerSelected) return false;
	} else if (!isHidden && getLayerBoundingBox(state.shapes.filter(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP))) {
		return false;
	}
	return (!isHidden && !!transformHandlesRef.current) || layersUnder(state, canvasRect(env), layerPress(e, 'grab')).length > 0;
}

/** A pointermove of a `grab` or a `pick`. Past the dead zone, a grab takes the layer under its start and the drag goes on from there. */
export function followLayerPress(env: Env, press: LayerPress, e: { clientX: number; clientY: number }): void {
	const { state, dispatchNow, transformRef, transformHandlesRef, drawingPointerTypeRef, setIsDrawing } = env;
	if (press.moved || isStillATap(press, e, slopOf(press))) return;
	press.moved = true;
	if (press.kind === 'pick' || state.tool !== 'move' || state.isAnimationPlaying) return;

	const rect = canvasRect(env);
	const startP = { x: press.x - rect.left, y: press.y - rect.top };
	const isOnActiveBox = !state.hiddenLayers.includes(state.currentLayerIndex) && isPointInsideGizmoBox(startP.x, startP.y, transformHandlesRef.current);
	const target = layersUnder(state, rect, press)[0] ?? (isOnActiveBox ? state.currentLayerIndex : null);
	if (target === null) return;

	press.kind = 'drag';
	press.before = { layer: state.currentLayerIndex, selected: state.isLayerSelected };
	const action = choose(state, target);
	// Rendered before the drag opens: the loop previews it on the layer of its own copy of the state, and one frame of the old one would jump.
	const live = action ? dispatchNow(action) : state;
	if (target !== state.currentLayerIndex) flashLayer(target, false);
	const box = getLayerBoundingBox(live.shapes.filter(s => s.zIndex === target * -BASE_DEPTH_STEP));
	if (!box) return;
	setIsDrawing(true);
	drawingPointerTypeRef.current = press.pointerType;
	transformRef.current = { ...startTransformAt(box, 'move', startP), engaged: true };
	followDrag(env, live, e.clientX - rect.left, e.clientY - rect.top);
}

/** The transform of the drag in flight, with the pointer at (x, y) of the canvas. */
export function followDrag({ transformRef, transformHandlesRef }: Pick<Env, 'transformRef' | 'transformHandlesRef'>, state: AppState, x: number, y: number): void {
	const t = transformRef.current;
	t.currentTransform = computeMoveTransform({
		mode: t.mode,
		startTransform: t.startTransform,
		startP: t.startP,
		pointerX: x,
		pointerY: y,
		handles: transformHandlesRef.current,
		focalLength: state.focalLength,
		cameraZ: state.camera.z,
		activeZ: state.currentLayerIndex * -BASE_DEPTH_STEP,
		drawingZoom: state.drawingZoom,
	});
}

/** The release of a press. True if it ended here: a tap, or a press that led nowhere. A drag is the caller's to commit. */
export function endLayerPress(env: Env, press: LayerPress, e: { clientX: number; clientY: number }): boolean {
	const { state, transformRef, drawingPointerTypeRef, setIsDrawing } = env;
	// By the hand's own margin however long it took: a slow finger that settled a few px away has dragged nothing.
	const isTap = isStillATap(press, e, handOf(press.pointerType).slop) && (press.kind === 'pick') === (state.tool !== 'move');
	if (press.kind !== 'drag') {
		if (isTap) tapLayer(env, press);
		return true;
	}
	// Escape has already ended the drag, or the empty layer's own move is on.
	if (!isTap || !transformRef.current.isActive) return false;
	setIsDrawing(false);
	drawingPointerTypeRef.current = null;
	transformRef.current.isActive = false;
	transformRef.current.mode = 'none';
	tapLayer(env, press);
	return true;
}

function tapLayer(env: Env, press: LayerPress): void {
	const { state, dispatch, layerTapRef, transformHandlesRef } = env;
	const { shapes, hiddenLayers, isLayerSolo, isAnimationMode, drawingZoom, drawingPan } = state;
	if (state.isAnimationPlaying) return;
	const rect = canvasRect(env);
	if (press.kind === 'drag' && state.isLayerSelected
		&& hitTestGizmo(press.x - rect.left, press.y - rect.top, transformHandlesRef.current, KNOB_RADIUS) !== 'move') return;

	const last = layerTapRef.current.cycle;
	const isAgain = !!last && last.shapes === shapes && last.hiddenLayers === hiddenLayers && last.isLayerSolo === isLayerSolo
		&& last.isAnimationMode === isAnimationMode && last.drawingZoom === drawingZoom && last.drawingPan === drawingPan
		&& state.isLayerSelected && last.pile[last.at] === state.currentLayerIndex
		&& Math.hypot(press.x - last.x, press.y - last.y) <= handOf(press.pointerType).spot;
	const pile = isAgain ? last.pile : layersUnder(state, rect, press);
	if (pile.length === 0) {
		layerTapRef.current.cycle = null;
		if (press.kind !== 'pick' && state.isLayerSelected) dispatch({ type: 'SET_LAYER_SELECTED', payload: false });
		return;
	}
	const at = isAgain ? (last.at + 1) % pile.length : 0;
	layerTapRef.current.cycle = { x: isAgain ? last.x : press.x, y: isAgain ? last.y : press.y, pile, at, shapes, hiddenLayers, isLayerSolo, isAnimationMode, drawingZoom, drawingPan };
	// A text still open on the canvas belongs to the layer it was begun on.
	if (state.textSession.isActive) dispatch({ type: 'COMMIT_TEXT_SESSION' });
	const action = choose(state, pile[at]);
	if (action) dispatch(action);
	flashLayer(pile[at]);
}

/** The press was another gesture's (a second finger, the palm, the app going to the background): what it changed is given back. */
export function dropLayerPress({ dispatch, layerTapRef }: Pick<Env, 'dispatch' | 'layerTapRef'>): void {
	const press = layerTapRef.current.press;
	layerTapRef.current.press = null;
	if (!press?.before) return;
	dispatch({ type: 'SET_CURRENT_LAYER', payload: press.before.layer });
	dispatch({ type: 'SET_LAYER_SELECTED', payload: press.before.selected });
}
