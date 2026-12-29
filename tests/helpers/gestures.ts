// The builders of the scripted gestures (handlerScenarios.ts, layerTapScenarios.ts) and the types of a scenario.
//
// Geometry of the stand-in canvas (tools/handlers-golden/runtime.ts): its rect is
// { left: 20, top: 10, width: 1000, height: 800 }, so the centre of the canvas is client (520, 410)
// and, at zoom 1 / pan 0 on layer 0, world (wx, wy) is client (520 + wx, 410 + wy).
import type { Action } from '../../src/types/strataActions';
import type { AppState, Shape } from '../../src/types/strataTypes';

type PointerKind = 'down' | 'move' | 'up' | 'leave' | 'cancel';
/** `cmd`: Ctrl on Windows, Cmd on a Mac — both are set, so a run gives the same trace on either. */
export type PointerOpts = { type?: 'mouse' | 'pen' | 'touch'; button?: number; isPrimary?: boolean; id?: number; shift?: boolean; alt?: boolean; cmd?: boolean; mx?: number; my?: number };
/** As Safari gives it, a touch may say what it is of. */
export type TouchAt = [x: number, y: number, touchType?: 'stylus' | 'direct'];
export type Step =
	| { tick: number }
	| { dispatch: Action }
	| { ref: string; value: unknown; merge?: boolean }
	| ({ pointer: PointerKind; x: number; y: number } & PointerOpts)
	| { touch: 'start' | 'move' | 'end' | 'cancel'; touches: TouchAt[] }
	| { lostCapture: number }
	| { key: string; ctrl?: boolean; up?: boolean };
export type HandlerScenario = { name: string; state?: Partial<AppState>; setup?: Action[]; steps: Step[] };

const CX = 520, CY = 410;
export const p = (pointer: PointerKind, wx: number, wy: number, o: PointerOpts = {}): Step => ({ pointer, x: CX + wx, y: CY + wy, ...o });
export const tick = (ms: number): Step => ({ tick: ms });
export const touch = (kind: 'start' | 'move' | 'end' | 'cancel', ...pts: TouchAt[]): Step => ({ touch: kind, touches: pts.map(([x, y, ...type]) => [CX + x, CY + y, ...type] as TouchAt) });
export const ref = (name: string, value: unknown, merge = false): Step => ({ ref: name, value, merge });
/** A key pressed (or, with `up`, released) while the handlers are live: see tools/handlers-golden/runtime.ts. */
export const key = (k: string, o: { ctrl?: boolean; up?: boolean } = {}): Step => ({ key: k, ...o });

/** down → moves → up, all with the same pointer options. */
export const drag = (pts: [number, number][], o: PointerOpts = {}, end: PointerKind = 'up'): Step[] => [
	p('down', pts[0][0], pts[0][1], o),
	...pts.slice(1).map(([x, y]) => p('move', x, y, o)),
	p(end, pts[pts.length - 1][0], pts[pts.length - 1][1], o),
];
export const square = (id: string, layer: number, x0 = 100, y0 = 100, x1 = 300, y1 = 250): Shape => ({
	id, color: '#222222', zIndex: layer * -150 || 0,
	points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
	isEraser: false, isDrawInside: false, isDrawBehind: false,
});
export const add = (s: Shape): Action => ({ type: 'ADD_SHAPE', payload: s });

/**
 * The gizmo handles the render loop would have projected for `square()` on layer 0 at zoom 1,
 * pan 0, in canvas px (client − rect origin): world + (500, 400). An INPUT of the scenarios.
 */
const HANDLES = {
	tl: { x: 600, y: 500 }, tr: { x: 800, y: 500 }, br: { x: 800, y: 650 }, bl: { x: 600, y: 650 },
	mt: { x: 700, y: 500 }, mb: { x: 700, y: 650 }, ml: { x: 600, y: 575 }, mr: { x: 800, y: 575 },
	rotate: { x: 700, y: 380 }, center: { x: 700, y: 575 },
};
export const moveSetup: Pick<HandlerScenario, 'state' | 'setup'> = { state: { tool: 'move' }, setup: [add(square('sq', 0))] };
export const withHandles = ref('transformHandlesRef', HANDLES);
