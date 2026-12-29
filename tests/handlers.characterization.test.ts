/// <reference types="node" />
// Pointer and touch handlers of StrataCanvas.tsx (handlers sprint, v3.26.53): what every scripted
// gesture dispatches and which refs each event changes, against a reference frozen with the
// handlers of v3.26.52 — before any of their logic moved to a module.
//
// tools/handlers-golden/harness.mjs cuts the LITERAL handler text out of the StrataCanvas.tsx of the
// working tree and runs it with the real reducer and the real pure modules it imports. So this
// test needs no change when a handler's logic moves to a module: it runs whatever the file holds
// now, and the trace has to stay the same. A refactor that turns it red changed behaviour.
//
// What it does NOT cover: when the browser delivers each event, React's render timing, the RAF,
// pointer capture by the real DOM, and getLayerBoundingBox (a geometric stand-in here). Those are
// the dev server and the iPad.
//
// The reference (fixtures/handlers.golden.json) is never regenerated to turn this green.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import { runHandlers } from '../tools/handlers-golden/harness.mjs';
import { HANDLER_SCENARIOS } from './helpers/handlerScenarios';
import { PALM_TOOLS, PALM_WAYS } from './helpers/palmScenarios';
import { withSmallStrokes } from './helpers/smallStrokes';
import { withBlobSeams } from './helpers/blobSeams';
import type { Point } from '../src/types/strataTypes';

type Event = { ev: string; actions: { type: string; payload?: unknown }[]; prevented: number; capture: string[]; log: unknown[]; refs: Record<string, unknown> };
type Trace = { trace: Event[]; state: Record<string, unknown> };

const golden: { _provenance: string; cases: Record<string, Trace> } =
	JSON.parse(readFileSync(join(__dirname, 'fixtures', 'handlers.golden.json'), 'utf8'));

/** Frozen with a peak in the seam of the smoothed blob (helpers/blobSeams.ts). */
const SEAM_CLOSED = ['draw/blob/smoothing', 'quickshape/blob/u/held/smoothing-symmetry'];

let now: Record<string, Trace> = {};
beforeAll(async () => {
	const source = readFileSync(join(__dirname, '..', 'src', 'components', 'strata', 'StrataCanvas.tsx'), 'utf8');
	now = await runHandlers(source) as Record<string, Trace>;
}, 60_000);

const dispatched = (t: Trace) => t.trace.flatMap(e => e.actions.map(a => a.type));

describe('StrataCanvas handlers · scripted gestures (reference: handlers of v3.26.52)', () => {
	it('the reference covers exactly the current scenarios', () => {
		expect(Object.keys(golden.cases).sort()).toEqual(HANDLER_SCENARIOS.map(s => s.name).sort());
	});

	it.each(HANDLER_SCENARIOS.map(s => [s.name] as const))('%s', name => {
		const drawn = SEAM_CLOSED.includes(name) ? golden.cases[name].trace.flatMap(e => e.refs.points ? [e.refs.points as Point[]] : []) : [];
		expect(now[name]).toEqual(withBlobSeams(withSmallStrokes(golden.cases[name]), drawn));
	});
});

// Readable anchors on top of the traces: if a scenario stops doing what its name says, the
// reference was frozen wrong, and this says so without opening a 600 kB fixture.
describe('StrataCanvas handlers · what the reference itself says', () => {
	const g = golden.cases;

	it('micro-strokes: a finger needs more than 2 samples; pen and mouse do not', () => {
		expect(dispatched(g['micro-stroke/touch/1-sample/discarded'])).not.toContain('ADD_SHAPE');
		expect(dispatched(g['micro-stroke/touch/2-samples/discarded'])).not.toContain('ADD_SHAPE');
		expect(dispatched(g['micro-stroke/touch/3-samples/kept'])).toContain('ADD_SHAPE');
		expect(dispatched(g['micro-stroke/pen/1-sample/kept'])).toContain('ADD_SHAPE');
		expect(dispatched(g['micro-stroke/mouse/2-samples/kept'])).toContain('ADD_SHAPE');
	});

	it('two-finger tap = UNDO under 300 ms; three-finger tap = REDO under 250 ms', () => {
		expect(dispatched(g['touch2/tap/299ms/undo'])).toEqual(['UNDO']);
		expect(dispatched(g['touch2/tap/300ms/nothing'])).toEqual([]);
		expect(dispatched(g['touch3/tap/249ms/redo'])).toEqual(['REDO']);
		expect(dispatched(g['touch3/tap/250ms/nothing'])).toEqual([]);
	});

	it('two fingers become a pinch only when their centre moves MORE than 10 px and they started at least 5 px apart', () => {
		expect(dispatched(g['touch2/tap/centre-moved-10px/still-a-tap'])).toEqual(['UNDO']);
		expect(dispatched(g['touch2/pinch/centre-moved-10.01px'])).toEqual(['SET_DRAWING_ZOOM']);
		expect(dispatched(g['touch2/fingers-together-under-5px/moved-but-no-pinch'])).toEqual([]);
		expect(dispatched(g['touch2/start-distance-exactly-5px/pinch'])).toEqual(['SET_DRAWING_ZOOM']);
	});

	it('pinch zoom stays within 0.5 – 3 and the 150 ms cooldown only holds back a finger', () => {
		expect(g['touch2/pinch/zoom-out/clamped-at-0.5'].state.drawingZoom).toBe(0.5);
		expect(g['touch2/pinch/zoom-in/clamped-at-3'].state.drawingZoom).toBe(3);
		expect(dispatched(g['touch2/after-a-pinch/touch-pointerdown/149ms/ignored'])).not.toContain('ADD_SHAPE');
		expect(dispatched(g['touch2/after-a-pinch/touch-pointerdown/150ms/draws'])).toContain('ADD_SHAPE');
		expect(dispatched(g['touch2/after-a-pinch/mouse-pointerdown/no-cooldown'])).toContain('ADD_SHAPE');
	});

	// Phase 6 finding, fixed here as it is: handleTouchMove only turns two fingers into a pinch when
	// their CENTRE moves more than 10 px. A perfectly symmetric spread leaves the centre where it
	// was: no zoom at all, and released under 300 ms it is read as a two-finger tap. Not changed in
	// this sprint; to be characterised on an iPad (real fingers rarely keep the centre still).
	it('[COMPORTAMIENTO ACTUAL · pinch con el centro quieto] spreading two fingers around a still centre never zooms, and released under 300 ms it undoes', () => {
		const quick = g['touch2/still-centre-pinch/released-under-300ms/undo'];
		expect(dispatched(quick)).toEqual(['UNDO']);
		expect(quick.state.drawingZoom).toBe(1);
		expect(quick.trace.some(e => e.refs.gesture && (e.refs.gesture as { isPinching: boolean }).isPinching)).toBe(false);
		const slow = g['touch2/still-centre-pinch/held-over-300ms/no-zoom-no-undo'];
		expect(dispatched(slow)).toEqual([]);
		expect(slow.state.drawingZoom).toBe(1);
	});

	it.each(['move', 'move/all-layers'])('%s: deselecting waits for the release, and a second finger or a cancel takes it back', table => {
		const sel = (name: string) => g[`${table}/${name}`].trace.flatMap(e => e.actions.filter(a => a.type === 'SET_LAYER_SELECTED').map(a => a.payload));
		const isDown = (e: Event) => e.ev.startsWith('pointerdown');
		expect(g[`${table}/selected/outside/deselect-on-release`].trace.filter(isDown).flatMap(e => e.actions.map(a => a.type))).not.toContain('SET_LAYER_SELECTED');
		expect(sel('selected/outside/deselect-on-release')).toEqual([false]);
		expect(sel('selected/outside/second-finger-cancels-the-deselect')).toEqual([]);
		expect(sel('selected/outside/pointercancel-keeps-the-selection')).toEqual([]);
		expect(sel('deselected/inside/select-and-drag')).toEqual([true]);
	});

	it('Move: the handles of a deselected layer are not there to be taken', () => {
		expect(dispatched(g['move/deselected/on-the-invisible-rotate-handle/no-op'])).toEqual([]);
	});

	it('Move: a 2 px drag is a click, every handle commits one TRANSFORM_LAYER, an abandoned drag commits nothing', () => {
		expect(dispatched(g['move/selected/inside/dead-zone/2px-is-a-click'])).not.toContain('TRANSFORM_LAYER');
		for (const name of ['move/selected/inside/drag', 'move/selected/corner/scale', 'move/selected/side/stretch-x', 'move/selected/side/stretch-y', 'move/selected/rotate-handle']) {
			expect(dispatched(g[name]).filter(t => t === 'TRANSFORM_LAYER'), name).toHaveLength(1);
		}
		for (const name of ['move/drag/second-finger-abandons-it', 'move/drag/third-finger-abandons-it', 'move/drag/pointercancel-discards-it']) {
			expect(dispatched(g[name]), name).not.toContain('TRANSFORM_LAYER');
		}
	});

	describe('touching the drawing to choose a layer', () => {
		const t = (name: string) => g[`layer-tap/${name}`];
		const chosen = (name: string) => t(name).trace.flatMap(e => e.log.flatMap(l => (Array.isArray(l) && l[0] === 'flashLayer' ? [l[1]] : [])));
		const active = (name: string) => [t(name).state.currentLayerIndex, t(name).state.isLayerSelected];

		it.each(['mouse', 'pen', 'touch'])('%s: the one on top, then down, then round; another place starts again; nothing there deselects', hand => {
			expect(chosen(`${hand}/top-then-down-then-round`)).toEqual([2, 1, 0, 2]);
			expect(chosen(`${hand}/another-place-starts-at-the-top`)).toEqual([2, 1, 0]);
			expect(active(`${hand}/nothing-there/deselects`)).toEqual([2, false]);
		});

		it('decides on the release, and is no step of the history', () => {
			for (const [name, { trace }] of Object.entries(g).filter(([k]) => k.startsWith('layer-tap/') && !k.includes('fingers'))) {
				for (const e of trace.filter(e => e.ev.startsWith('pointerdown'))) expect(e.actions.map(a => a.type), name).not.toContain('SET_CURRENT_LAYER');
			}
			expect(t('mouse/top-then-down-then-round').state.historyIndex).toBe(t('cancel/keeps-everything').state.historyIndex);
		});

		it('each hand has its margin in screen px, and what is under it wins over what is beside it', () => {
			for (const name of ['touch/14px-is-on-it', 'pen/7px-is-on-it', 'mouse/5px-is-on-it', 'zoomed-out/the-margin-is-screen-px', 'under-it-wins-over-beside-it']) expect(active(`near/${name}`), name).toEqual([0, true]);
			for (const name of ['touch/18px-is-nothing', 'pen/10px-is-nothing', 'mouse/8px-is-nothing']) expect(active(`near/${name}`), name).toEqual([2, false]);
		});

		it('hidden layers, erased ink and the frames that are not on screen are not there', () => {
			expect(chosen('hidden-layers-never')).toEqual([2]);
			expect(active('hidden-active-layer/takes-one-it-sees')).toEqual([1, true]);
			expect(active('erased-ink-does-not-count')).toEqual([1, true]);
			expect(active('animation/only-the-frame-on-screen')).toEqual([2, false]);
			expect(chosen('animation/playing/chooses-nothing')).toEqual([]);
		});

		it('a drag moves the chosen layer wherever it begins, and with none chosen the one it touches', () => {
			const moved = (name: string) => t(name).trace.flatMap(e => e.actions.filter(a => a.type === 'TRANSFORM_LAYER').map(a => (a.payload as { layerIndex: number }).layerIndex));
			expect(moved('drag/outside-the-box/moves-the-chosen-one')).toEqual([2]);
			expect(moved('drag/over-another-layer/moves-the-chosen-one')).toEqual([2]);
			expect(moved('drag/deselected/takes-the-one-it-touches')).toEqual([0]);
			expect(moved('drag/deselected/on-nothing')).toEqual([]);
			for (const name of ['mouse/2px', 'pen/5px', 'touch/9px']) expect(moved(`slop/${name}-is-a-tap`), name).toEqual([]);
			for (const name of ['mouse/4px', 'pen/7px', 'touch/11px']) expect(moved(`slop/${name}-is-a-drag`), name).toEqual([2]);
		});

		it('handles, two and three fingers, a cancel and «Todas las capas» choose nothing', () => {
			for (const name of ['handle/corner/drag-scales', 'handle/corner/tap-does-nothing', 'two-fingers/undo', 'three-fingers/redo', 'cancel/keeps-everything', 'all-layers/on-ink/chooses-nothing']) {
				expect(chosen(name), name).toEqual([]);
				expect(t(name).state.currentLayerIndex, name).toBe(2);
			}
			for (const name of ['two-fingers/after-a-grab/gives-the-layer-back', 'cancel/after-a-grab/gives-the-layer-back']) expect(active(name), name).toEqual([2, false]);
		});

		it('Ctrl or Cmd with any other tool chooses, and leaves no point and the same tool', () => {
			for (const tool of ['brush', 'eraser', 'blob', 'text']) {
				expect(dispatched(t(`ctrl/${tool}/chooses`)), tool).toEqual(['SET_CURRENT_LAYER']);
				expect(active(`ctrl/${tool}/chooses`), tool).toEqual([0, true]);
			}
			const words = t('ctrl/text/open-words-stay-on-their-layer');
			expect(dispatched(words)).toEqual(['COMMIT_TEXT_SESSION', 'SET_CURRENT_LAYER']);
			expect((words.state.shapes as { type?: string; zIndex: number }[]).find(s => s.type === 'text')?.zIndex).toBe(-300);
			expect(dispatched(t('ctrl/brush/drag-does-nothing'))).toEqual([]);
			expect(dispatched(t('ctrl/brush/nothing-there'))).toEqual([]);
		});
	});

	describe('the pen at work and another contact', () => {
		const shapes = (name: string) => g[`palm/${name}`].state.shapes as { id: string; color: string; points: Point[]; originalPoints?: Point[]; isEraser: boolean }[];
		const width = (s: { points: Point[]; originalPoints?: Point[] }) => {
			const xs = (s.originalPoints ?? s.points).map(q => q.x);
			return Math.round(Math.max(...xs) - Math.min(...xs));
		};

		it.each(PALM_TOOLS.flatMap(tool => PALM_WAYS.map(way => [tool, way])))('%s: a palm (%s) neither cuts, bends nor undoes what the pen does', (tool, way) => {
			const [is, alone] = [g[`palm/${tool}/${way}`].state, g[`palm/${tool}/alone`].state];
			for (const what of ['shapes', 'drawingZoom', 'drawingPan', 'historyIndex', 'currentLayerIndex']) expect(is[what], what).toEqual(alone[what]);
			expect(is.isDrawing).toBe(false);
		});

		it('alone, each tool does its own', () => {
			expect(shapes('brush/alone')).toHaveLength(3);
			expect(shapes('eraser/alone').at(-1)?.isEraser).toBe(true);
			for (const tool of ['move', 'move-all']) expect(shapes(`${tool}/alone`)[0].points[0].x, tool).not.toBe(-150);
		});

		it('a pen that left without a word: what it drew stays, and the finger that comes next draws', () => {
			for (const name of ['safari/a-finger-draws', 'safari/touchstart-comes-first', 'its-capture/a-finger-draws']) {
				expect(shapes(`pen-lost/${name}`).slice(2).map(width), name).toEqual([90, 160]);
				expect(g[`palm/pen-lost/${name}`].state.isDrawing, name).toBe(false);
			}
			// With two fingers it is their gesture: the undo takes the pen's stroke away, as it would after a lift.
			expect(dispatched(g['palm/pen-lost/safari/two-fingers-undo']).filter(t => t !== 'SET_DRAWING_ACTIVE')).toEqual(['ADD_SHAPE', 'UNDO']);
			expect(dispatched(g['palm/pen-lost/its-capture/moving-a-layer/a-finger-moves-it-on']).filter(t => t === 'TRANSFORM_LAYER')).toHaveLength(2);
			expect(shapes('pen-cancelled/a-finger-draws').slice(2).map(width)).toEqual([160]);
		});

		it('a pen that rests, however long, keeps its stroke', () => {
			for (const name of ['pen-resting/safari/a-long-while/palm-has-no-say', 'no-touch-types/the-pen-is-there']) expect(shapes(name).slice(2).map(width), name).toEqual([250]);
		});
	});

	it('flat view: a second finger turns a one-finger pan into a pinch from where the pan was, and a palm landing under a Pencil pan does not re-seed it', () => {
		const pans = (name: string) => g[name].trace.flatMap(e => e.actions.filter(a => a.type === 'SET_DRAWING_ZOOM').map(a => a.payload as { zoom: number; pan: { x: number; y: number } }));
		const takeover = g['flat/touch1/pan/second-finger-lands/pinch-takes-over'];
		expect(dispatched(takeover)).not.toContain('UNDO');
		const second = takeover.trace.findIndex(e => e.ev.startsWith('touchstart') && e.refs.isPanning === false);
		expect(second).toBeGreaterThan(0);
		// The pinch starts from the pan the finger left, and the first finger's own pointermoves no longer pan.
		const lastPan = pans('flat/touch1/pan/second-finger-lands/pinch-takes-over')[1];
		const pinch = takeover.trace.find(e => (e.refs.gesture as { isPinching?: boolean } | undefined)?.isPinching);
		expect((pinch!.refs.gesture as { startPan: unknown }).startPan).toEqual(lastPan.pan);
		expect(takeover.trace.slice(second).filter(e => e.ev.startsWith('pointermove')).every(e => e.actions.length === 0)).toBe(true);
		expect(takeover.state.drawingZoom).toBeGreaterThan(1);
		// Pencil pan 30 px per step from the same anchor, before and after the palm's pointerdown.
		expect(pans('flat/pen/pan/palm-lands/pan-not-reseeded').map(p => p.pan)).toEqual([{ x: 42, y: -27 }, { x: 72, y: -17 }, { x: 102, y: 8 }]);
	});

	it('QuickShape · a one-finger tap within 1.5 s of releasing a snapped shape makes it perfect, once, as one more undo step', () => {
		const perfected = (name: string) => g[name].trace.flatMap(e => e.actions.filter(a => a.type === 'PERFECT_QUICKSHAPE').map(a => a.payload as { id: string; points: { x: number; y: number }[]; originalPoints?: { x: number; y: number }[] }[]));
		// max / min distance from the centre of the spine: a square ≈ √2 (corners vs mid-sides), a circle 1.
		const spread = (pts: { x: number; y: number }[]) => {
			const cx = pts.reduce((s, q) => s + q.x, 0) / pts.length, cy = pts.reduce((s, q) => s + q.y, 0) / pts.length;
			const d = pts.map(q => Math.hypot(q.x - cx, q.y - cy));
			return Math.max(...d) / Math.min(...d);
		};
		for (const name of ['quickshape/tap-after/rect/300ms/square', 'quickshape/tap-after/rect/1500ms/square', 'quickshape/tap-after/touch-drawn-rect/square']) {
			const [shapes] = perfected(name);
			expect(shapes, name).toHaveLength(1);
			expect(spread(shapes[0].originalPoints!), name).toBeCloseTo(Math.SQRT2, 1);
			expect(g[name].state.shapes as unknown[], name).toHaveLength(1);
		}
		expect(spread(perfected('quickshape/tap-after/ellipse/circle')[0][0].originalPoints!)).toBeCloseTo(1, 1);
		expect(spread(perfected('quickshape/tap-after/blob-u/square')[0][0].points)).toBeCloseTo(Math.SQRT2, 1);
		const line = perfected('quickshape/tap-after/line/15deg')[0][0].originalPoints!;
		const angle = Math.atan2(line[line.length - 1].y - line[0].y, line[line.length - 1].x - line[0].x) * 180 / Math.PI;
		expect(angle / 15).toBeCloseTo(Math.round(angle / 15), 6);
		expect(perfected('quickshape/tap-after/rect/symmetry/both')[0]).toHaveLength(2);
		expect(perfected('quickshape/tap-after/rect/second-tap/nothing-more')).toHaveLength(1);
		const undo = g['quickshape/tap-after/rect/then-undo-twice/free-then-hand'];
		expect(dispatched(undo).filter(t => ['ADD_QUICKSHAPE', 'PERFECT_QUICKSHAPE', 'UNDO'].includes(t))).toEqual(['ADD_QUICKSHAPE', 'PERFECT_QUICKSHAPE', 'UNDO', 'UNDO']);
		expect(undo.state.historyIndex).toBe(1);
		for (const name of ['quickshape/tap-after/rect/1600ms/nothing', 'quickshape/tap-after/rect/shift-already-perfect/nothing', 'quickshape/tap-after/rect/perfect-switch/nothing', 'quickshape/tap-after/no-snap/nothing', 'quickshape/tap-after/esc-back-to-hand/nothing', 'quickshape/tap-after/rect/finger-drag-draws', 'quickshape/tap-after/rect/pen-stroke-in-between/nothing']) {
			expect(perfected(name), name).toEqual([]);
		}
		expect(dispatched(g['quickshape/tap-after/rect/two-finger-tap/undo'])).toContain('UNDO');
	});

	it('CINEMA double click frames in Órbita, only within 300 ms and 40 px, and nowhere else', () => {
		const poi = (name: string) => dispatched(g[name]).filter(t => t === 'SET_POINT_OF_INTEREST').length;
		expect(poi('poi/orbit/double-click/299ms')).toBe(1);
		expect(poi('poi/orbit/double-click/40px-apart')).toBe(1);
		// The failed pair re-arms: the third click frames.
		const framedAt = (name: string) => g[name].trace.map(e => e.actions.filter(a => a.type === 'SET_POINT_OF_INTEREST').length);
		expect(framedAt('poi/orbit/double-click/300ms/re-arms')).toEqual([0, 0, 1]);
		expect(framedAt('poi/orbit/double-click/40.01px-apart/re-arms-on-the-second')).toEqual([0, 0, 1]);
		// In a preset and in Storytelling the same two clicks dispatch nothing.
		for (const view of ['arc', 'forward', 'storytelling']) expect(dispatched(g[`cinema/${view}/double-click-is-ignored`])).toEqual([]);
	});
});
