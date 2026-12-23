// v3.33.1 (Moisés: «al retornar a draw, el dibujo cambia a una posición diferente a la que había dejado»): the zoom and pan
// of DRAW are the artist's. CINEMA places a frame that DRAW does not show whole with a view of its own (`gateView`).
import { describe, expect, it } from 'vitest';
import { base, run, diorOf } from './helpers/fixtures';
import { flatExportState, flatGateCamera, formatGateOf, frameViewOf, gateStageFit, stageFitView } from '../src/utils/formatGate';
import type { AppState, DrawFormat } from '../src/types/strataTypes';

const stage = { w: 1180, h: 820 };
const f45: DrawFormat = { type: '4:5', orientation: 'portrait', rect: { x: -260, y: -325, w: 520, h: 650 } };
const detail = { zoom: 2.4, pan: { x: 310, y: -140 } };
const drawing = (): AppState => ({ ...run(base(), { type: 'SET_DRAWING_ZOOM', payload: detail }), otherFormat: f45, cinematicType: 'arc' });
const viewOf = (s: AppState) => ({ zoom: s.drawingZoom, pan: s.drawingPan });
const toCinema = { type: 'SET_MODE', payload: 'cinematic' } as const;
const toDraw = { type: 'SET_MODE', payload: 'drawing' } as const;
/** What useFormatGate does on entering a 3D preset. */
const enter = (s: AppState) => { const c = run(s, toCinema); return run(c, { type: 'SET_GATE_VIEW', payload: gateStageFit(c, stage) }); };

describe('la vista de Dibujar no la toca Cine', () => {
	it('con un detalle ampliado, el marco de Cine cabe entero y Dibujar vuelve donde estaba', () => {
		const c = enter(drawing());
		const g = formatGateOf(c, stage)!;
		expect(g.x >= 0 && g.y >= 0 && g.x + g.w <= stage.w && g.y + g.h <= stage.h).toBe(true);
		expect(viewOf(c)).toEqual(detail);
		const back = run(c, toDraw);
		expect(viewOf(back)).toEqual(detail);
		expect(back.gateView).toBeNull();
		// And the next visit finds the frame in the same place.
		expect(formatGateOf(enter(back), stage)).toEqual(g);
	});

	it('de un preset a Plana, con su cámara movida, y vuelta', () => {
		const c = run(enter(drawing()), { type: 'SET_CINEMATIC_TYPE', payload: 'flat' });
		expect(stageFitView(c, frameViewOf(c), stage)).toBe(c.gateView);
		const cam = flatGateCamera(c, c.gateView!);
		const flat = run(c, { type: 'SET_FLAT_FRAME_VIEW', payload: { view: detail, ...cam } });
		const moved = run(flat, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 1.7, pan: { x: 33, y: 44 } } });
		expect(formatGateOf(moved, stage)).toEqual(formatGateOf(enter(drawing()), stage));
		expect(viewOf(run(moved, { type: 'RESET_DRAWING_VIEW' }))).toEqual(cam);
		expect(flatExportState(moved).gateView).toBeNull();
		expect(viewOf(run(moved, toDraw))).toEqual(detail);
		expect(viewOf(run(moved, { type: 'SET_CINEMATIC_TYPE', payload: 'arc' }, toDraw))).toEqual(detail);
	});

	it('en un preset 3D ningún gesto mueve la vista de Dibujar', () => {
		const c = run(drawing(), toCinema);
		expect(run(c, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 1, pan: { x: 0, y: 0 } } })).toBe(c);
	});

	it('pulsar Cine estando en Cine no descoloca el marco', () => {
		const c = enter(drawing());
		expect(run(c, toCinema).gateView).toEqual(c.gateView);
	});

	it('Plana sin marco sigue compartiendo la vista con Dibujar (docs/flat-view-proposal.md, D4)', () => {
		const s = run({ ...drawing(), otherFormat: null, cinematicType: 'flat' }, toCinema, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 1.5, pan: { x: 7, y: 8 } } }, toDraw);
		expect(viewOf(s)).toEqual({ zoom: 1.5, pan: { x: 7, y: 8 } });
	});

	it('ni ensucia el proyecto ni viaja en el .dior', () => {
		const c = { ...run(drawing(), toCinema), isDirty: false };
		const placed = run(c, { type: 'SET_GATE_VIEW', payload: gateStageFit(c, stage) });
		expect(placed.isDirty).toBe(false);
		expect(Object.keys(diorOf(placed))).toEqual(Object.keys(diorOf(c)));
	});
});
