// Touching the drawing to choose a layer (canvas/layerTap.ts): Move with one layer, and Ctrl / Cmd with any other tool.
import type { AppState } from '../../src/types/strataTypes';
import type { Action } from '../../src/types/strataActions';
import { add, drag, p, ref, square, tick, touch, type HandlerScenario, type PointerOpts, type Step } from './gestures';

/** Three layers over each other: all of them at ALL, `back` alone at BACK, nothing at NONE. */
const LAYERS: Action[] = [
	{ type: 'ADD_LAYER' }, { type: 'ADD_LAYER' },
	add(square('back', 0, -300, -200, 300, 200)), add(square('mid', 1, -120, -90, 60, 80)), add(square('front', 2, 0, 0, 160, 140)),
];
const ALL: [number, number] = [30, 40], BACK: [number, number] = [-250, 150], NONE: [number, number] = [400, 330];
/** The handles of a box in world units, as the render loop leaves them at zoom 1 (canvas px: world + (500, 400)). */
const handlesOf = (x0: number, y0: number, x1: number, y1: number) => {
	const l = 500 + x0, r = 500 + x1, t = 400 + y0, b = 400 + y1, cx = (l + r) / 2, cy = (t + b) / 2;
	return {
		tl: { x: l, y: t }, tr: { x: r, y: t }, br: { x: r, y: b }, bl: { x: l, y: b },
		mt: { x: cx, y: t }, mb: { x: cx, y: b }, ml: { x: l, y: cy }, mr: { x: r, y: cy },
		rotate: { x: cx, y: t - 120 }, center: { x: cx, y: cy },
	};
};
const FRONT_BOX = ref('transformHandlesRef', handlesOf(0, 0, 160, 140));
/** The left side of `back` (world −300) as DRAW shows it from `front`, two layers nearer (utils/scenePlane.ts). */
const BACK_EDGE = -300 * 10000 / 10300;
const DESELECT: Step = { dispatch: { type: 'SET_LAYER_SELECTED', payload: false } };

const move = (name: string, steps: Step[], state: Partial<AppState> = {}, setup: Action[] = []): HandlerScenario =>
	({ name: `layer-tap/${name}`, state: { tool: 'move', ...state }, setup: [...LAYERS, ...setup], steps: [FRONT_BOX, ...steps] });
const tap = ([x, y]: [number, number], o: PointerOpts = {}): Step[] => [p('down', x, y, o), tick(60), p('up', x, y, o), tick(200)];
const PEN: PointerOpts = { type: 'pen', id: 2 }, FINGER: PointerOpts = { type: 'touch', id: 7 }, OTHER: PointerOpts = { type: 'touch', id: 8, isPrimary: false };
const byHand = { mouse: {}, pen: PEN, touch: FINGER } as const;

/** As browsers tell it: each pointer event before its touch event, and only the first finger primary. */
const TWO_FINGER_TAP: Step[] = [
	p('down', ...BACK, FINGER), touch('start', BACK), p('down', -150, 150, OTHER), touch('start', BACK, [-150, 150]), tick(60),
	p('up', ...BACK, FINGER), touch('end', [-150, 150]), p('up', -150, 150, OTHER), touch('end'),
];

export const layerTapScenarios: HandlerScenario[] = [
	...Object.entries(byHand).flatMap(([hand, o]) => [
		move(`${hand}/top-then-down-then-round`, [...tap(ALL, o), ...tap(ALL, o), ...tap(ALL, o), ...tap(ALL, o)]),
		move(`${hand}/another-place-starts-at-the-top`, [...tap(ALL, o), ...tap(ALL, o), ...tap(BACK, o)]),
		move(`${hand}/nothing-there/deselects`, tap(NONE, o)),
	]),
	// A line under the point beats a nearer layer beside it; beside everything, the hand's own margin decides.
	move('near/touch/14px-is-on-it', tap([BACK_EDGE - 14, 0], FINGER)),
	move('near/touch/18px-is-nothing', tap([BACK_EDGE - 18, 0], FINGER)),
	move('near/pen/7px-is-on-it', tap([BACK_EDGE - 7, 0], PEN)),
	move('near/pen/10px-is-nothing', tap([BACK_EDGE - 10, 0], PEN)),
	move('near/mouse/5px-is-on-it', tap([BACK_EDGE - 5, 0])),
	move('near/mouse/8px-is-nothing', tap([BACK_EDGE - 8, 0])),
	move('near/under-it-wins-over-beside-it', tap([-5, 100], FINGER)),
	move('near/zoomed-out/the-margin-is-screen-px', tap([BACK_EDGE / 2 - 14, 0], FINGER), { drawingZoom: 0.5 }),
	move('hidden-layers-never', tap(ALL), {}, [{ type: 'TOGGLE_LAYER_VISIBILITY', payload: 1 }]),
	move('hidden-active-layer/takes-one-it-sees', tap(ALL), {}, [{ type: 'TOGGLE_LAYER_VISIBILITY', payload: 2 }]),
	move('erased-ink-does-not-count', tap(ALL), {}, [add({ ...square('hole', 2, 10, 20, 50, 60), isEraser: true })]),
	move('empty-active-layer/takes-another', [ref('transformHandlesRef', null), ...tap(BACK)], {}, [{ type: 'ADD_LAYER' }]),

	// A drag: the chosen layer wherever it begins; with none chosen, the one it touches.
	move('drag/outside-the-box/moves-the-chosen-one', drag([BACK, [-240, 150], [-200, 130]])),
	move('drag/over-another-layer/moves-the-chosen-one', drag([[-100, -60], [-90, -60], [-60, -40]], FINGER)),
	move('drag/deselected/takes-the-one-it-touches', [DESELECT, ...drag([BACK, [-240, 150], [-200, 130]])]),
	move('drag/deselected/on-nothing', [DESELECT, ...drag([NONE, [410, 330], [450, 300]])]),
	...([['mouse', 2, 'tap'], ['mouse', 4, 'drag'], ['pen', 5, 'tap'], ['pen', 7, 'drag'], ['touch', 9, 'tap'], ['touch', 11, 'drag']] as const).map(([hand, px, what]) =>
		move(`slop/${hand}/${px}px-is-a-${what}`, [p('down', ...ALL, byHand[hand]), tick(40), p('move', ALL[0] + px, ALL[1], byHand[hand]), p('up', ALL[0] + px, ALL[1], byHand[hand])])),
	move('slop/touch/held-300ms/adjusts-by-4px', [p('down', ...ALL, FINGER), tick(340), p('move', ALL[0] + 4, ALL[1], FINGER), p('up', ALL[0] + 4, ALL[1], FINGER)]),
	move('slop/touch/settled-5px-away-then-held/is-a-tap', [p('down', ...BACK, FINGER), tick(100), p('move', BACK[0] + 5, BACK[1], FINGER), tick(300), p('up', BACK[0] + 5, BACK[1], FINGER)]),

	// Handles come before the drawing.
	move('handle/corner/drag-scales', drag([[160, 140], [170, 150], [200, 180]])),
	move('handle/corner/tap-does-nothing', tap([165, 145], FINGER)),
	move('handle/corner/tap-beside-the-knob/means-the-drawing', tap([190, 140], FINGER)),

	// Two and three fingers never change the layer.
	move('two-fingers/undo', TWO_FINGER_TAP),
	move('two-fingers/deselected/undo', [DESELECT, ...TWO_FINGER_TAP]),
	move('two-fingers/after-a-grab/gives-the-layer-back', [DESELECT, p('down', ...BACK, FINGER), p('move', -230, 150, FINGER), touch('start', [-230, 150], [-150, 150]), touch('move', [-260, 150], [-100, 150]), touch('end'), p('up', -260, 150, FINGER)]),
	move('three-fingers/redo', [p('down', ...BACK, FINGER), touch('start', BACK), touch('start', BACK, [-150, 150], [-50, 150]), tick(60), touch('end'), p('up', ...BACK, FINGER)]),
	move('cancel/keeps-everything', [p('down', ...BACK, FINGER), p('cancel', ...BACK, FINGER)]),
	move('cancel/after-a-grab/gives-the-layer-back', [DESELECT, p('down', ...BACK), p('move', -230, 150), p('cancel', -230, 150)]),
	move('pen/a-palm-has-no-say', [p('down', ...BACK, PEN), touch('start', [200, 300]), p('down', 200, 300, FINGER), p('up', 200, 300, FINGER), touch('end'), p('up', ...BACK, PEN)]),

	// «Todas las capas»: a tap chooses nothing.
	move('all-layers/on-ink/chooses-nothing', tap(BACK), {}, [{ type: 'SET_MOVE_ALL_LAYERS', payload: true }]),
	move('animation/only-the-frame-on-screen', tap(BACK), { isAnimationMode: true }),
	move('animation/a-pinned-background/is-not-chosen', tap(BACK), { isAnimationMode: true }, [{ type: 'TOGGLE_3D_LOCK', payload: 0 }]),
	move('animation/playing/chooses-nothing', tap(BACK), { isAnimationMode: true, isAnimationPlaying: true }),
	move('animation/turned-on-between-two-taps/starts-at-the-top', [...tap(ALL), { dispatch: { type: 'TOGGLE_ANIMATION_MODE' } }, ...tap(ALL)]),

	// Ctrl (Cmd) with any other tool: no point, no change of tool.
	...(['brush', 'eraser', 'blob', 'text'] as const).map(tool => move(`ctrl/${tool}/chooses`, tap(BACK, { cmd: true }), { tool })),
	move('ctrl/text/open-words-stay-on-their-layer', tap(BACK, { cmd: true }), { tool: 'text' }, [{ type: 'START_TEXT_SESSION', payload: { x: 300, y: 300 } }, { type: 'UPDATE_TEXT_SESSION', payload: { content: 'hola' } }]),
	move('ctrl/brush/again-goes-down', [...tap(ALL, { cmd: true }), ...tap(ALL, { cmd: true })], { tool: 'brush' }),
	move('ctrl/brush/drag-does-nothing', drag([BACK, [-200, 150], [-100, 100]], { cmd: true }), { tool: 'brush' }),
	move('ctrl/brush/nothing-there', tap(NONE, { cmd: true }), { tool: 'brush' }),
	move('ctrl/brush/hidden-active-layer', tap(BACK, { cmd: true }), { tool: 'brush' }, [{ type: 'TOGGLE_LAYER_VISIBILITY', payload: 2 }]),
	move('ctrl/move/like-a-plain-tap', tap(BACK, { cmd: true })),
];
