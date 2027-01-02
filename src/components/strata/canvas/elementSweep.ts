import { flushSync } from 'react-dom';
import type { Shape } from '../../../types/strataTypes';
import { pxPerWorldOf } from '../../../utils/strokeSmoothing';
import { mirrorOf } from '../../../utils/symmetryAxis';
import { elementFinder, twinOf, type ElementFinder } from './elementsUnder';
import type { CanvasHandlerEnv } from './handlerEnv';
import { clientToWorld } from './pointerMath';
import type { setSweep, Sweep } from './sweep';

/**
 * The Eraser in its third way (constants/eraser.ts, 'element'): what it touches goes whole, and no eraser is added to the drawing.
 * All that falls in one gesture is one step. What can fall is what was seen when the hand came down: if what is on top goes, what was
 * under it stays until the next touch.
 *
 * The mouse and the pen take at once. A finger takes when it moves or lifts: until then it may be the first of two, which undo, or the palm.
 * What it looks at is in canvas/elementsUnder.ts, and what it changes, in state/elements.ts.
 */

/** What each hand needs (screen px): how far from a thin line it may be and still mean it, and how far it goes before it is moving. */
const HAND = { mouse: { reach: 3, slop: 2 }, pen: { reach: 5, slop: 4 }, touch: { reach: 10, slop: 8 } };
/** Moving, this much of its reach: the hand goes over what it wants, and what it only passes by is not for it. */
const PASSING = .5;
/** A finger that rests longer (ms) without moving was not a tap: the palm. */
const TAP_MS = 700;
/** The way between two events is looked at by stretches no shorter than this (screen px). */
const STEP = 4;

const handOf = (pointerType: string) => HAND[pointerType as keyof typeof HAND] ?? HAND.mouse;
export const reachOf = (pointerType: string): number => handOf(pointerType).reach;

/** What is looked for when something is pointed at, in a layer as it is now. */
export function finderOf(state: CanvasHandlerEnv['state'], layerZ: number): { shapes: Shape[]; under: ElementFinder } {
	const shapes = state.shapes.filter(s => s.zIndex === layerZ);
	return { shapes, under: elementFinder(shapes, state, pxPerWorldOf(state, layerZ)) };
}

type At = { clientX: number; clientY: number };

/**
 * The app goes to the background with the hand down. iPadOS may close it there, and what is kept then (hooks/useAutoSave.ts) is the drawing as it is:
 * what fell and is not a step yet comes back now, and not once the app is seen again (gestureReset.ts). The window hears it before the autosave.
 */
let giveBack: (() => void) | null = null;
const onHide = () => { if (document.visibilityState === 'hidden') giveBack?.(); };

export const elementSweep: Parameters<typeof setSweep>[0] = (env, down, from) => {
	const { state, getActiveZ } = env;
	const isFinger = down.pointerType === 'touch', { reach, slop } = handOf(down.pointerType), since = Date.now();
	const { shapes, under } = finderOf({ ...state, shapes: from }, getActiveZ(state.currentLayerIndex)), mirror = mirrorOf(state);
	const taken = new Set<Shape>();
	let at: At = down, isMoving = false;

	/** What there is from where the hand was to here. */
	const take = ({ state, dispatch, canvasRef, canvasRectRef, getActiveZ }: CanvasHandlerEnv, to: At, within: number) => {
		const rect = canvasRectRef.current || canvasRef.current!.getBoundingClientRect();
		const pointOf = ({ clientX, clientY }: At) => {
			const { worldX, worldY } = clientToWorld(clientX, clientY, rect, state.drawingZoom, state.drawingPan, state.focalLength, state.camera.z, getActiveZ(state.currentLayerIndex));
			return { x: worldX, y: worldY };
		};
		const fallen: Shape[] = [];
		for (const shape of under(pointOf(at), pointOf(to), within)) for (const s of [shape, mirror && twinOf(shape, shapes, mirror)]) {
			if (!s || taken.has(s)) continue;
			taken.add(s);
			fallen.push(s);
		}
		at = to;
		if (fallen.length) dispatch({ type: 'TAKE_ELEMENTS', payload: fallen });
	};

	const sweep: Sweep = {
		from,
		hasTaken: () => taken.size > 0,
		begin: env => { if (!isFinger) take(env, down, reach); },
		follow: (env, e) => {
			if (!isMoving) {
				if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) <= slop) return;
				isMoving = true;
				if (isFinger) take(env, down, reach);
			}
			for (const m of [...e.nativeEvent?.getCoalescedEvents?.() ?? [], e]) {
				if (m === e || Math.hypot(m.clientX - at.clientX, m.clientY - at.clientY) >= STEP) take(env, m, reach * PASSING);
			}
		},
		end: env => {
			if (isFinger && !isMoving && Date.now() - since < TAP_MS) take(env, down, reach);
			if (!taken.size) return false;
			env.dispatch({ type: 'COMMIT_TAKEN_ELEMENTS' });
			return true;
		},
	};
	giveBack = () => {
		if (env.sweepRef.current !== sweep || !taken.size) return;
		taken.clear();
		flushSync(() => env.dispatch({ type: 'GIVE_BACK_ELEMENTS', payload: from }));
	};
	window.addEventListener('visibilitychange', onHide, true);   // always the same one: it is there once
	return sweep;
};
