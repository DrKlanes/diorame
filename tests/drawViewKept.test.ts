// v3.33.1 (Moisés: «al retornar a draw, el dibujo cambia a una posición diferente a la que había dejado»): the zoom and pan
// of DRAW are the artist's. v3.33.2: DRAW and CINEMA have a view each, as each has its frame.
import { describe, expect, it } from 'vitest';
import { base, run, diorOf } from './helpers/fixtures';
import { flatExportState, flatGateCamera, formatGateOf, frameViewOf, gateOnNewStage, gateStageFit, scaleView, stageFitView } from '../src/utils/formatGate';
import { cinemaWindow, setCinemaStage } from '../src/utils/orbitView';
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

	it('al girar la tableta en Cine el marco cabe entero, y al volver a girarla está donde estaba', () => {
		const upright = { w: 820, h: 1180 };
		const wide: DrawFormat = { type: '16:9', orientation: 'landscape', rect: { x: -500, y: -281, w: 1000, h: 562 } };
		const turn = (s: AppState, to: typeof stage) => {
			const placed = gateOnNewStage(s, to)!;
			const moved = run(s, { type: 'SET_GATE_VIEW', payload: placed.gateView });
			return placed.camera ? run(moved, { type: 'SET_DRAWING_ZOOM', payload: placed.camera }) : moved;
		};
		const whole = (s: AppState, on: typeof stage) => { const g = formatGateOf(s, on)!; return g.x >= 0 && g.y >= 0 && g.x + g.w <= on.w && g.y + g.h <= on.h; };

		for (const view of [{ zoom: 1, pan: { x: 0, y: 0 } }, detail]) {
			const c = enter({ ...drawing(), otherFormat: wide, drawingZoom: view.zoom, drawingPan: view.pan });
			const turned = turn(c, upright);
			expect([whole(c, upright), whole(turned, upright)]).toEqual([false, true]);
			expect(formatGateOf(turn(turned, stage), stage)).toEqual(formatGateOf(c, stage));
			expect(viewOf(run(turned, toDraw))).toEqual(view);

			// Plana, with its own camera moved: the picture inside the frame is the same, turned or not.
			const flat = run(c, { type: 'SET_CINEMATIC_TYPE', payload: 'flat' }, { type: 'SET_FLAT_FRAME_VIEW', payload: { view, zoom: 1.7, pan: { x: 33, y: 44 } } });
			const flatTurned = turn(flat, upright);
			expect(whole(flatTurned, upright)).toBe(true);
			const seen = (s: AppState) => flatExportState(s).format!.rect;
			for (const k of ['x', 'y', 'w', 'h'] as const) expect(seen(flatTurned)[k]).toBeCloseTo(seen(flat)[k], 9);

			// Left there and found again after turning in another preset.
			const elsewhere = turn(run(flat, { type: 'SET_CINEMATIC_TYPE', payload: 'arc' }), upright);
			const kept = elsewhere.flatCamera!;
			const again = run(elsewhere, { type: 'SET_CINEMATIC_TYPE', payload: 'flat' }, { type: 'SET_FLAT_FRAME_VIEW', payload: { view, ...scaleView(kept, frameViewOf(elsewhere).zoom / kept.gateZoom) } });
			for (const k of ['x', 'y', 'w', 'h'] as const) expect(seen(again)[k]).toBeCloseTo(seen(flat)[k], 9);
		}
		// A frame that fits either way stays where Dibujar has it.
		expect(gateOnNewStage(run({ ...drawing(), drawingZoom: 1, drawingPan: { x: 0, y: 0 } }, toCinema), upright)).toBeNull();
	});

	it('en un preset 3D ningún gesto mueve la vista de Dibujar', () => {
		const c = run(drawing(), toCinema);
		expect(run(c, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 1, pan: { x: 0, y: 0 } } })).toBe(c);
	});

	it('pulsar Cine estando en Cine no descoloca el marco', () => {
		const c = enter(drawing());
		expect(run(c, toCinema).gateView).toEqual(c.gateView);
	});

	it('Plana sin marco abre con la vista de Dibujar y, una vez movida, cada modo conserva la suya', () => {
		const own = { zoom: 1.5, pan: { x: 7, y: 8 } }, other = { zoom: 0.8, pan: { x: -90, y: 12 } };
		const plana = run({ ...drawing(), otherFormat: null, cinematicType: 'flat' }, toCinema);
		expect(viewOf(plana)).toEqual(detail);
		const back = run(plana, { type: 'SET_DRAWING_ZOOM', payload: own }, toDraw);
		expect(viewOf(back)).toEqual(detail);
		const again = run(back, { type: 'SET_DRAWING_ZOOM', payload: other }, toCinema);
		expect(viewOf(again)).toEqual(own);
		expect(viewOf(run(again, toDraw))).toEqual(other);
		expect(viewOf(run(again, toDraw, toCinema))).toEqual(own);
	});

	it('mientras no se mueva la de Cine, sigue a la de Dibujar', () => {
		const other = { zoom: 0.8, pan: { x: -90, y: 12 } };
		const s = run({ ...drawing(), otherFormat: null, cinematicType: 'flat' }, toCinema, toDraw, { type: 'SET_DRAWING_ZOOM', payload: other }, toCinema);
		expect(viewOf(s)).toEqual(other);
	});

	it('vaciar el lienzo desde Cine deja las dos vistas en el centro', () => {
		const s = run(enter(drawing()), { type: 'CLEAR_CANVAS' }, { type: 'SET_CINEMATIC_TYPE', payload: 'flat' }, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 2, pan: { x: 5, y: 5 } } }, toDraw);
		expect(viewOf(s)).toEqual({ zoom: 1, pan: { x: 0, y: 0 } });
	});

	it('la ventana de Cine que se guarda dibujando es la que Cine abriría: la suya si la tiene', () => {
		setCinemaStage(stage.w, stage.h);
		try {
			const moved = run(drawing(), toCinema, { type: 'SET_CINEMATIC_TYPE', payload: 'flat' }, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 0.6, pan: { x: 40, y: 10 } } }, { type: 'SET_CINEMATIC_TYPE', payload: 'arc' });
			const { live, ...inCinema } = cinemaWindow(moved)!;
			expect(live).toBe(true);
			expect(cinemaWindow(run(moved, toDraw))).toEqual(inCinema);
		} finally { setCinemaStage(0, 0); }
	});

	it('ni ensucia el proyecto ni viaja en el .dior', () => {
		const c = { ...run(drawing(), toCinema), isDirty: false };
		const placed = run(c, { type: 'SET_GATE_VIEW', payload: gateStageFit(c, stage) });
		expect(placed.isDirty).toBe(false);
		expect(Object.keys(diorOf(placed))).toEqual(Object.keys(diorOf(c)));
	});
});
