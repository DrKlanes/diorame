// «Todas las capas» of the Move tool (v3.31.72): the scene transformed as one block through the real reducer, and the
// live preview against what the release commits.
import { describe, it, expect } from 'vitest';
import { DRAW_FOCAL_LENGTH } from '../src/constants/renderConstants';
import { scenePlaneScale } from '../src/utils/scenePlane';
import { sceneProjection } from '../src/components/strata/canvas/scenePreview';
import { createProjectInto, type FrameProjectionParams } from '../src/components/strata/canvas/transformPoint';
import type { TransformRefState } from '../src/components/strata/canvas/renderPipeline';
import { fitTarget, fitTransform } from '../src/components/strata/canvas/sceneBox';
import type { AppState, LayerTransform } from '../src/types/strataTypes';
import { CATALOGUE } from './helpers/actions';
import { DEPTH, base, blob, diorOf, eraser, layerOf, looks, picture, PICTURE, richState, run, straight, stroke, type Action } from './helpers/fixtures';

const T: LayerTransform = { rotation: 0.4, scale: 0.6, dx: 35, dy: -80, centerX: 120, centerY: 60 };
const STRETCH: LayerTransform = { rotation: 0, scale: 1, scaleX: 1.7, scaleY: 0.5, dx: 0, dy: 0, centerX: 120, centerY: 60 };
const scene = (t: LayerTransform): Action => ({ type: 'TRANSFORM_ALL_LAYERS', payload: t });
const ON: Action[] = [{ type: 'SET_TOOL', payload: 'move' }, { type: 'SET_MOVE_ALL_LAYERS', payload: true }];

/** Where DRAW puts every point on screen (zoom 1, no pan), seen from the active layer. */
const onScreen = (s: AppState) => s.shapes.flatMap(shape => {
	const r = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + shape.zIndex + s.currentLayerIndex * DEPTH);
	return shape.points.map(p => ({ x: p.x * r, y: p.y * r }));
});
const map = (t: LayerTransform) => (p: { x: number; y: number }) => {
	const cos = Math.cos(t.rotation), sin = Math.sin(t.rotation), ox = p.x - t.centerX, oy = p.y - t.centerY;
	return { x: (ox * cos - oy * sin) * (t.scaleX ?? t.scale) + t.centerX + t.dx, y: (ox * sin + oy * cos) * (t.scaleY ?? t.scale) + t.centerY + t.dy };
};
const close = (a: { x: number; y: number }[], b: { x: number; y: number }[]) => {
	expect(a).toHaveLength(b.length);
	expect(Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)))).toBeLessThan(1e-9);
};
const text = { id: 'txt', type: 'text' as const, text: 'Hola', fontSize: 40, rotation: 0, points: [{ x: 50, y: 20 }], color: '#000', zIndex: -2 * DEPTH };

describe('Todas las capas · reducer', () => {
	it.each([['escalar, girar y mover', T], ['estirar', STRETCH]] as const)('%s: en Dibujar toda la escena se mueve como un solo dibujo', (_n, t) => {
		const before = richState(1);
		const after = run(before, scene(t));
		close(onScreen(after), onScreen(before).map(map(t)));
		expect(after.shapes.map(layerOf)).toEqual(before.shapes.map(layerOf));
		expect(after.totalLayers).toBe(before.totalLayers);
	});

	it.each(['horizontal', 'vertical'] as const)('voltear %s: un eje común para todas', (direction) => {
		const before = richState(1);
		const after = run(before, { type: 'FLIP_ALL_LAYERS', payload: { direction, centerX: 90, centerY: -30 } });
		close(onScreen(after), onScreen(before).map(p => (direction === 'horizontal' ? { x: 180 - p.x, y: p.y } : { x: p.x, y: -60 - p.y })));
	});

	it('un solo paso de deshacer lo devuelve todo, y rehacer lo repite', () => {
		const before = richState(1);
		const after = run(before, scene(T));
		expect(after.history).toHaveLength(before.history.length + 1);
		const undone = run(after, { type: 'UNDO' });
		expect(looks(undone)).toEqual(looks(before));
		expect(undone.layerBrushSettings).toEqual(before.layerBrushSettings);
		expect(undone.currentBrushThickness).toBe(before.currentBrushThickness);
		const redone = run(undone, { type: 'REDO' });
		expect(looks(redone)).toEqual(looks(after));
		expect(redone.layerBrushSettings).toEqual(after.layerBrushSettings);
	});

	it('el grosor de cada capa sigue a sus trazos y el slider a la activa; con varios grosores manda el que estaba en vigor', () => {
		const before = run(base('tapered', 20),
			{ type: 'ADD_SHAPE', payload: stroke('a', 'tapered', straight(0), 20) }, { type: 'ADD_LAYER' },
			{ type: 'ADD_SHAPE', payload: stroke('b', 'ink', straight(30), 40, 1) }, { type: 'ADD_SHAPE', payload: stroke('c', 'ink', straight(60), 8, 1) });
		const s = { ...before, layerBrushSettings: { 0: { thickness: 20, mode: 'tapered' as const }, 1: { thickness: 40, mode: 'ink' as const } } };
		const after = run(s, scene({ ...T, scale: 0.5 }));
		expect(after.layerBrushSettings).toEqual({ 0: { thickness: 10, mode: 'tapered' }, 1: { thickness: 20, mode: 'ink' } });
		expect(after.currentBrushThickness).toBe(20);
		expect(after.brushMode).toBe('ink');
	});

	it('las ocultas y las fijadas van con las demás', () => {
		const before = run(richState(1), { type: 'TOGGLE_LAYER_VISIBILITY', payload: 0 }, { type: 'TOGGLE_3D_LOCK', payload: 2 });
		close(onScreen(run(before, scene(T))), onScreen(before).map(map(T)));
	});

	it('en animación cada fotograma se transforma visto desde sí mismo; el fijado, desde el actual', () => {
		const s = run(richState(1), { type: 'TOGGLE_3D_LOCK', payload: 2 }, { type: 'TOGGLE_ANIMATION_MODE' });
		expect(scenePlaneScale(s, 0)).toBe(1);
		expect(scenePlaneScale(s, -2 * DEPTH)).toBeCloseTo(DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH - DEPTH * (2 - s.currentLayerIndex)), 12);
		const frame0 = (x: AppState) => x.shapes.filter(q => layerOf(q) === 0).flatMap(q => q.points);
		close(frame0(run(s, scene(T))), frame0(s).map(map(T)));
	});

	it('el marco de Formato no se mueve; el punto de interés viaja y vuelve al deshacer, salvo que se haya puesto otro', () => {
		const poi = { x: 200, y: -40, z: -2 * DEPTH };
		const format = { type: '1:1' as const, orientation: 'portrait' as const, rect: { x: -200, y: -200, w: 400, h: 400 } };
		const before = run(richState(1), { type: 'SET_FORMAT', payload: format }, { type: 'SET_POINT_OF_INTEREST', payload: poi });
		const after = run(before, scene(T));
		expect(after.format).toEqual(format);
		const r = scenePlaneScale(before, poi.z);
		close([{ x: after.pointOfInterest!.x * r, y: after.pointOfInterest!.y * r }], [map(T)({ x: poi.x * r, y: poi.y * r })]);
		expect(after.pointOfInterest!.z).toBe(poi.z);
		expect(run(after, { type: 'UNDO' }).pointOfInterest).toEqual(poi);
		expect(run(after, { type: 'UNDO' }, { type: 'REDO' }).pointOfInterest).toEqual(after.pointOfInterest);
		const other = { x: 1, y: 2, z: 0 };
		expect(run(after, { type: 'SET_POINT_OF_INTEREST', payload: other }, { type: 'UNDO' }).pointOfInterest).toEqual(other);
	});

	it('texto, imagen, goma y grupo de capas acopladas: la escala llega a todos', () => {
		const before = run(base(), { type: 'ADD_SHAPE', payload: blob('b0') }, { type: 'ADD_LAYER' }, { type: 'ADD_SHAPE', payload: blob('b1', 1, 60) },
			{ type: 'ADD_SHAPE', payload: eraser('e1', 1) }, { type: 'MERGE_LAYER_DOWN' }, { type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture('pic', 'img') } },
			{ type: 'ADD_SHAPE', payload: { ...text, zIndex: -DEPTH } });
		expect(before.shapes.some(s => s.group)).toBe(true);
		const after = run(before, scene(T));
		close(onScreen(after), onScreen(before).map(map(T)));
		expect(after.shapes.map(s => s.group)).toEqual(before.shapes.map(s => s.group));
		expect(after.shapes.find(s => s.id === 'txt')).toMatchObject({ fontSize: 24, rotation: 0.4 });
	});

	it('una escena vacía no gasta un paso', () => {
		const s = base();
		expect(run(s, scene(T))).toBe(s);
		expect(run(s, { type: 'FLIP_ALL_LAYERS', payload: { direction: 'horizontal', centerX: 0, centerY: 0 } })).toBe(s);
	});
});

describe('Todas las capas · el interruptor', () => {
	const on = run(richState(1), ...ON);

	it('no ensucia, no gasta un paso y no viaja en el archivo', () => {
		const clean = run(richState(1), ON[0], { type: 'MARK_CLEAN' });
		const s = run(clean, ON[1]);
		expect(s.moveAllLayers).toBe(true);
		expect(s.isDirty).toBe(false);
		expect(s.history).toBe(clean.history);
		expect(diorOf(s)).not.toHaveProperty('moveAllLayers');
	});

	it('sigue encendido al transformar, deshacer, reelegir Mover u ocultar una capa', () => {
		for (const a of [scene(T), { type: 'UNDO' }, ON[0], { type: 'TOGGLE_LAYER_VISIBILITY', payload: 0 }, { type: 'SET_LAYER_SELECTED', payload: false }] as Action[]) {
			expect(run(on, a).moveAllLayers, a.type).toBe(true);
		}
	});

	it('se apaga solo al cambiar de herramienta, elegir una capa (también la activa), cambiar la pila o abrir otro dibujo', () => {
		const off = ['SET_TOOL', 'SET_CURRENT_LAYER', 'NEXT_LAYER', 'PREV_LAYER', 'ADD_LAYER', 'DELETE_CURRENT_LAYER', 'MERGE_LAYER_DOWN', 'DUPLICATE_LAYER', 'ADD_IMAGE', 'CLEAR_CANVAS', 'LOAD_PROJECT'];
		for (const type of off) {
			const action = type === 'SET_TOOL' ? { type: 'SET_TOOL', payload: 'brush' } as Action : CATALOGUE.find(e => e.action.type === type)!.action;
			expect(run(on, action).moveAllLayers, type).toBe(false);
		}
		expect(run(on, { type: 'SET_CURRENT_LAYER', payload: 1 }).moveAllLayers).toBe(false);
	});
});

describe('Todas las capas · vista previa y «Encajar»', () => {
	it.each([['girar y escalar', T], ['estirar', STRETCH]] as const)('%s: lo que se ve al arrastrar es lo que queda al soltar', (_n, t) => {
		const before = richState(1), after = run(before, scene(t));
		const frame = { isCinematic: false, camera: before.camera, viewZoom: 0.7, viewPan: { x: 13, y: -9 }, centerXScreen: 500, centerYScreen: 400 } as unknown as FrameProjectionParams;
		const drag = { currentTransform: { x: t.dx, y: t.dy, scale: t.scale, rotation: t.rotation, scaleX: t.scaleX, scaleY: t.scaleY }, centerX: t.centerX, centerY: t.centerY } as TransformRefState;
		before.shapes.forEach((s, i) => {
			const project = createProjectInto({ z: s.zIndex, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, frame);
			const preview = sceneProjection(project, drag, scenePlaneScale(before, s.zIndex));
			const at = (f: typeof project, p: { x: number; y: number }) => { const o = { x: 0, y: 0, scale: 0, opacity: 0 }; f(p.x, p.y, o); return o; };
			close(s.points.map(p => at(preview, p)), after.shapes[i].points.map(p => at(project, p)));
			if (s.brushThickness) expect(s.brushThickness * at(preview, s.points[0]).scale).toBeCloseTo(after.shapes[i].brushThickness! * at(project, s.points[0]).scale, 9);
		});
	});

	const box = { minX: -2000, minY: -900, maxX: 2100, maxY: 2280, cx: 50, cy: 690 };

	it('mete la caja entera y centrada en el marco, y a la segunda no hace nada', () => {
		const t = fitTransform(box, { x: -400, y: -300, w: 800, h: 600 })!;
		expect(t.scale).toBeCloseTo(600 / 3180, 12);
		const placed = [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.maxY }].map(map(t));
		expect(placed[0].y).toBeCloseTo(-300, 9);
		expect(placed[1].y).toBeCloseTo(300, 9);
		expect(placed[0].x + placed[1].x).toBeCloseTo(0, 9);
		const [a, b] = placed;
		expect(fitTransform({ minX: a.x, minY: a.y, maxX: b.x, maxY: b.y, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }, { x: -400, y: -300, w: 800, h: 600 })).toBeNull();
	});

	it('el destino es el marco visto desde la capa activa o, sin marco, la vista libre de barras', () => {
		const s = run(richState(1), { type: 'SET_VIEWPORT_SIZE', payload: { w: 1180, h: 820 } }, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 0.5, pan: { x: 100, y: 0 } } });
		const view = fitTarget(s)!;
		expect(view.x + view.w / 2).toBeCloseTo(-200, 9);
		expect(view.y + view.h / 2).toBeCloseTo(0, 9);
		expect(view.w).toBeLessThan(1180 / 0.5);
		const rect = { x: -200, y: -200, w: 400, h: 400 };
		const k = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + DEPTH);
		const framed = fitTarget({ ...s, format: { type: '1:1', orientation: 'portrait', rect } })!;
		expect(framed.w).toBeCloseTo(400 * k, 9);
	});
});
