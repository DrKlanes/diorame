// «Solo esta capa» (state/soloLayer.ts): a way of looking, that changes nothing of the drawing and goes off by itself.
import { describe, expect, it } from 'vitest';
import { frameLayers } from '../src/components/strata/canvas/frameView';
import type { RenderContext } from '../src/components/strata/canvas/renderContext';
import { layersWith } from '../src/components/strata/newui/recolor/offer';
import { isAside, isSeenInDraw } from '../src/state/soloLayer';
import type { AppState } from '../src/types/strataTypes';
import { inkOf } from '../src/utils/sameInk';
import { CATALOGUE } from './helpers/actions';
import { base, diorOf, richState, run, zOf, type Action } from './helpers/fixtures';

const SOLO: Action = { type: 'SET_LAYER_SOLO', payload: true }, OFF: Action = { type: 'SET_LAYER_SOLO', payload: false };
const go = (layer: number): Action => ({ type: 'SET_CURRENT_LAYER', payload: layer });
const clean = run(richState(1), { type: 'MARK_CLEAN' }), on = run(clean, SOLO);
const seen = (s: AppState) => Array.from({ length: s.totalLayers }, (_, i) => i).filter(i => isSeenInDraw(s, i));

describe('a way of looking', () => {
	it('leaves the drawing, its file, its eyes and its history as they were, on and off', () => {
		expect(on.isLayerSolo).toBe(true);
		for (const s of [on, run(on, OFF)]) {
			expect({ ...s, isLayerSolo: false }).toEqual(clean);
			for (const key of ['shapes', 'hiddenLayers', 'history', 'historyIndex', 'isDirty'] as const) expect(s[key]).toBe(clean[key]);
			expect(JSON.stringify(diorOf(s))).toBe(JSON.stringify(diorOf(clean)));
		}
	});

	it('is of the chosen layer, whichever it is, also a new one and after an undo', () => {
		for (const s of [on, run(on, go(0)), run(on, go(2)), run(on, { type: 'ADD_LAYER' }), run(on, { type: 'ADD_LAYER' }, { type: 'UNDO' })]) {
			expect(s.isLayerSolo).toBe(true);
			expect(seen(s)).toEqual([s.currentLayerIndex]);
		}
	});

	it('does not open the eye of the chosen one', () => {
		const s = run(on, go(1), { type: 'TOGGLE_LAYER_VISIBILITY', payload: 1 });
		expect([s.isLayerSolo, seen(s), isAside(s, 1)]).toEqual([true, [], false]);
	});
});

describe('on its own', () => {
	const LEAVES = ['TOGGLE_ANIMATION_MODE', 'CLEAR_CANVAS', 'LOAD_PROJECT'];

	it('goes off in CINEMA, in an animation, with «Todas las capas» and with another drawing, and with nothing else', () => {
		for (const { label, action, setup = [] } of CATALOGUE) {
			const before = run(richState(1), ...setup, SOLO);
			if (!before.isLayerSolo || action.type === 'SET_LAYER_SOLO' || action.type === 'HELP_RESTORE') continue;
			const after = run(before, action), goes = LEAVES.includes(action.type) || after.mode !== 'drawing' || after.isAnimationMode || (action.type === 'SET_MOVE_ALL_LAYERS' && action.payload);
			expect(after.isLayerSolo, label).toBe(!goes);
		}
		expect(run(on, { type: 'SET_MODE', payload: 'cinematic' }, { type: 'SET_MODE', payload: 'drawing' }).isLayerSolo).toBe(false);
	});

	it('is not turned on where it is not, and turns «Todas las capas» off', () => {
		expect(run(clean, { type: 'SET_MODE', payload: 'cinematic' }, SOLO).isLayerSolo).toBe(false);
		expect(run(base(), { type: 'TOGGLE_ANIMATION_MODE' }, SOLO).isLayerSolo).toBe(false);
		const s = run(clean, { type: 'SET_TOOL', payload: 'move' }, { type: 'SET_MOVE_ALL_LAYERS', payload: true }, SOLO);
		expect([s.isLayerSolo, s.moveAllLayers]).toEqual([true, false]);
	});
});

describe('who heeds it', () => {
	const zs = [0, -300, -600], frame = (s: AppState, more: Partial<RenderContext> = {}) =>
		frameLayers({ state: s, sortedZs: zs, shapesByZ: new Map(), isDrawing: false, currentPoints: [], ...more } as unknown as RenderContext, -300);

	it('the live canvas, and nothing that comes out of the drawing', () => {
		expect(frame(clean)).toBe(zs);
		expect(frame(on)).toEqual([-300]);
		expect(frame(on, { skipCinematicOverlays: true })).toBe(zs);
		expect(frame(on, { skipCinematicOverlays: true, renderZsOverride: [-600] })).toEqual([-600]);
	});

	it('the change of an ink in the other layers: only in the ones one sees', () => {
		const ink = clean.shapes.map(inkOf).find(i => i !== null && layersWith(clean, i).length > 0) ?? null;
		if (ink === null) throw new Error('no ink in two layers');
		expect(layersWith(on, ink)).toEqual([]);
		const change: Action = { type: 'CHANGE_INK', payload: { from: ink, to: '#123456', everywhere: true } };
		const layersOf = (s: AppState) => new Set(s.shapes.filter(shape => inkOf(shape) === '#123456').map(shape => shape.zIndex));
		expect(layersOf(run(clean, change)).size).toBeGreaterThan(1);
		expect([...layersOf(run(on, change))].every(z => z === zOf(on.currentLayerIndex))).toBe(true);
	});
});
