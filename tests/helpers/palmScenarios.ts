// The pen at work and another contact on the canvas (canvas/penStroke.ts, canvas/lostPen.ts). Each pointer event comes before its
// touch event, as browsers tell it. In Safari the pen is one more touch, marked `stylus`; in the others it is none.
import type { AppState } from '../../src/types/strataTypes';
import { add, p, square, tick, touch, type HandlerScenario, type PointerOpts, type Step, type TouchAt } from './gestures';

const PEN: PointerOpts = { type: 'pen', id: 2 }, PALM: PointerOpts = { type: 'touch', id: 7 }, OTHER: PointerOpts = { type: 'touch', id: 8, isPrimary: false };
type At = [number, number];
const FIRST: At[] = [[-100, 0], [-70, 10], [-40, 0]], REST: At[] = [[0, 10], [40, 0], [80, 10], [120, 0]];
const REST_AT: At = [200, 300], MOVED: At = [230, 340];
const moves = (pts: At[], o: PointerOpts) => pts.map(([x, y]) => p('move', x, y, o));
const begin = [p('down', -130, 0, PEN), ...moves(FIRST, PEN)];
const end = [...moves(REST, PEN), p('up', 120, 0, PEN)];
const palmDown: Step[] = [p('down', ...REST_AT, PALM), touch('start', REST_AT)];
const palmUp: Step[] = [p('up', ...REST_AT, PALM), touch('end')];
const twoDown: Step[] = [...palmDown, p('down', 260, 340, OTHER), touch('start', REST_AT, [260, 340])];
const stylus = ([x, y]: At): TouchAt => [x, y, 'stylus'], direct = ([x, y]: At): TouchAt => [x, y, 'direct'];
/** Safari: the pen's own touchstart, after its pointerdown. */
const beginInSafari = [begin[0], touch('start', stylus([-130, 0])), ...begin.slice(1)];
/** The pen is gone with no word of it, and a finger draws. */
const FINGER_LINE: At[] = [[-100, 200], [-60, 205], [-20, 200], [20, 205], [60, 200]];
const finger = (o: PointerOpts = PALM): Step[] => [
	p('down', ...FINGER_LINE[0], o), touch('start', direct(FINGER_LINE[0])),
	...FINGER_LINE.slice(1).flatMap(at => [p('move', ...at, o), touch('move', direct(at))]),
	p('up', 60, 200, o), touch('end'),
];

/** Under each tool, the pen's gesture with a palm in every way it may come. All of a tool have to end as its `alone`. */
const withPalm: [string, Step[]][] = [
	['alone', [...begin, ...end]],
	['lands-and-stays', [...begin, ...palmDown, ...end, ...palmUp]],
	['lands-and-lifts', [...begin, ...palmDown, ...palmUp, ...end]],
	['lands/safari', [...beginInSafari, p('down', ...REST_AT, PALM), touch('start', stylus([-40, 0]), direct(REST_AT)), ...end, touch('end', direct(REST_AT)), ...palmUp]],
	['was-there/lifts', [...palmDown, ...begin, ...palmUp, ...end]],
	['was-there/cancelled', [...palmDown, ...begin, p('cancel', ...REST_AT, PALM), touch('cancel'), ...end]],
	['was-there/moves', [...palmDown, ...begin, p('move', ...MOVED, PALM), touch('move', MOVED), ...end, ...palmUp]],
	['two-were-there/move', [...twoDown, ...begin, touch('move', MOVED, [300, 380]), ...end, touch('end')]],
	['two-were-there/lift-at-once', [...twoDown, ...begin, ...palmUp, ...end]],
];
const TOOLS: Record<string, Partial<AppState>> = {
	brush: { tool: 'brush', brushMode: 'tapered' }, eraser: { tool: 'eraser' }, move: { tool: 'move' }, 'move-all': { tool: 'move', moveAllLayers: true },
};
export const PALM_TOOLS = Object.keys(TOOLS);
export const PALM_WAYS = withPalm.map(([way]) => way);

const drawn = [add(square('a', 0, -150, -40, 150, 40)), add(square('b', 0, 30, 0, 50, 20))];
const pen = (name: string, steps: Step[], tool = 'brush'): HandlerScenario => ({ name: `palm/${name}`, state: TOOLS[tool], setup: drawn, steps });

export const palmScenarios: HandlerScenario[] = [
	...PALM_TOOLS.flatMap(tool => withPalm.map(([way, steps]) => pen(`${tool}/${way}`, steps, tool))),
	pen('pen-lost/safari/a-finger-draws', [...beginInSafari, tick(4000), ...finger()]),
	pen('pen-lost/safari/two-fingers-undo', [...beginInSafari, tick(4000), p('down', -50, 200, PALM), p('down', 50, 200, OTHER), touch('start', direct([-50, 200]), direct([50, 200])), tick(80), touch('end')]),
	pen('pen-lost/safari/touchstart-comes-first', [...beginInSafari, touch('start', direct(FINGER_LINE[0])), ...finger().filter(s => 'pointer' in s)]),
	pen('pen-lost/its-capture/a-finger-draws', [...begin, { lostCapture: 2 }, ...finger()]),
	pen('pen-lost/its-capture/moving-a-layer/a-finger-moves-it-on', [...begin, { lostCapture: 2 }, ...finger()], 'move'),
	pen('pen-cancelled/a-finger-draws', [...beginInSafari, p('cancel', -40, 0, PEN), tick(200), ...finger()]),
	pen('pen-resting/safari/a-long-while/palm-has-no-say', [...beginInSafari, tick(20000), p('down', ...REST_AT, PALM), touch('start', stylus([-40, 0]), direct(REST_AT)), ...palmUp, ...end]),
	pen('no-touch-types/the-pen-is-there', [...begin, tick(20000), ...palmDown, ...palmUp, ...end]),
];
