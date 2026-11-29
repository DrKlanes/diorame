// QuickShape (v3.26.110): the recognizer of utils/quickShape.ts on synthetic strokes sampled like the
// pointer handler samples them (a point every > 3 world units), clean, noisy and «almost» — the ones that
// must NOT be recognized (letters, arrows, handwriting) — and the ADD_QUICKSHAPE undo contract.
import { describe, it, expect } from 'vitest';
import { recognizeQuickShape, quickShapeOutline, adjustQuickShape, perfectQuickShape, type QuickShape } from '../src/utils/quickShape';
import { quickShapeStroke } from '../src/components/strata/canvas/quickShapeGesture';
import { base, run, stroke, straight } from './helpers/fixtures';
import type { Point } from '../src/types/strataTypes';

type P = { x: number; y: number };

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

/** Pointer samples along a polyline: a point every `gap` units, ± `noise` units of hand tremor. */
const sample = (path: P[], { gap = 5, noise = 0, seed = 1 } = {}): Point[] => {
	const r = rng(seed);
	const out: Point[] = [];
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / gap));
		for (let j = i === 1 ? 0 : 1; j <= n; j++) {
			out.push({ x: a.x + (b.x - a.x) * j / n + (r() - 0.5) * 2 * noise, y: a.y + (b.y - a.y) * j / n + (r() - 0.5) * 2 * noise, pressure: 0.5 });
		}
	}
	return out;
};
const rotate = (p: P[], deg: number, cx = 0, cy = 0) => {
	const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
	return p.map(q => ({ x: cx + (q.x - cx) * c - (q.y - cy) * s, y: cy + (q.x - cx) * s + (q.y - cy) * c }));
};
const rectPath = (w: number, h: number, x0 = 0, y0 = 0, overshoot = 0): P[] =>
	[{ x: x0 + w * 0.3, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }, { x: x0, y: y0 }, { x: x0 + w * 0.3 + overshoot, y: y0 }];
const ellipsePath = (rx: number, ry: number, cx = 0, cy = 0, turns = 1, t0 = 0.3): P[] =>
	Array.from({ length: 121 }, (_, i) => { const t = t0 + turns * 2 * Math.PI * i / 120; return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) }; });

const PX1 = { pxPerWorld: 1 };
const kind = (s: QuickShape | null) => s?.fit.kind ?? null;
const deg = (rad: number) => rad * 180 / Math.PI;

describe('QuickShape · reconoce', () => {
	it('línea limpia horizontal → línea a 0°, desde el punto de inicio', () => {
		const s = recognizeQuickShape(sample([{ x: 10, y: 20 }, { x: 310, y: 20 }]), PX1)!;
		expect(s.fit).toMatchObject({ kind: 'line', a: { x: 10, y: 20 } });
		if (s.fit.kind === 'line') { expect(s.fit.b.x).toBeCloseTo(310, 0); expect(s.fit.b.y).toBeCloseTo(20, 6); }
	});
	it('línea ruidosa a 30° → línea a ~30° (fuera de la tolerancia de 4°: se respeta el ángulo)', () => {
		const s = recognizeQuickShape(sample(rotate([{ x: 0, y: 0 }, { x: 300, y: 0 }], 30), { noise: 2, seed: 3 }), PX1)!;
		expect(s.fit.kind).toBe('line');
		if (s.fit.kind === 'line') expect(deg(Math.atan2(s.fit.b.y - s.fit.a.y, s.fit.b.x - s.fit.a.x))).toBeCloseTo(30, 0);
	});
	it.each([[43, 45], [-3, 0], [87, 90], [134, 135]])('línea a %s° → enderezada a %s°', (a, want) => {
		const s = recognizeQuickShape(sample(rotate([{ x: 0, y: 0 }, { x: 300, y: 0 }], a), { noise: 1, seed: 5 }), PX1)!;
		expect(s.fit.kind).toBe('line');
		if (s.fit.kind === 'line') expect(deg(Math.atan2(s.fit.b.y - s.fit.a.y, s.fit.b.x - s.fit.a.x))).toBeCloseTo(want, 6);
	});
	it('rectángulo limpio 200×120 → rectángulo recto', () => {
		const s = recognizeQuickShape(sample(rectPath(200, 120)), PX1)!;
		expect(s.fit).toMatchObject({ kind: 'rect', square: false });
		if (s.fit.kind === 'rect') { expect(s.fit.angle).toBe(0); expect(Math.max(s.fit.w, s.fit.h)).toBeCloseTo(200, 0); expect(Math.min(s.fit.w, s.fit.h)).toBeCloseTo(120, 0); }
	});
	it('rectángulo ruidoso con el final pasado del inicio → rectángulo', () => {
		expect(kind(recognizeQuickShape(sample(rectPath(260, 150, 40, 30, 60), { noise: 3, seed: 7 }), PX1))).toBe('rect');
	});
	it('rectángulo girado 20° → respeta el ángulo; girado 5° → enderezado', () => {
		const a = recognizeQuickShape(sample(rotate(rectPath(240, 140), 20, 120, 70), { noise: 2, seed: 9 }), PX1)!;
		expect(a.fit.kind).toBe('rect');
		if (a.fit.kind === 'rect') expect(Math.abs(deg(a.fit.angle))).toBeCloseTo(20, 0);
		const b = recognizeQuickShape(sample(rotate(rectPath(240, 140), 5, 120, 70), { noise: 2, seed: 9 }), PX1)!;
		if (b.fit.kind !== 'rect') throw new Error('not a rect');
		expect(b.fit.angle).toBe(0);
	});
	it('casi cuadrado (lados a 4 %) → cuadrado; lados a 15 % → rectángulo', () => {
		const sq = recognizeQuickShape(sample(rectPath(200, 192), { noise: 1 }), PX1)!;
		expect(sq.fit).toMatchObject({ kind: 'rect', square: true });
		if (sq.fit.kind === 'rect') expect(sq.fit.w).toBe(sq.fit.h);
		expect(recognizeQuickShape(sample(rectPath(200, 170), { noise: 1 }), PX1)!.fit).toMatchObject({ kind: 'rect', square: false });
	});
	it('elipse 200×110 → elipse; girada 30° → respeta el ángulo', () => {
		const s = recognizeQuickShape(sample(ellipsePath(100, 55, 150, 100), { noise: 1.5 }), PX1)!;
		expect(s.fit).toMatchObject({ kind: 'ellipse', circle: false });
		if (s.fit.kind === 'ellipse') { expect(s.fit.angle).toBe(0); expect(s.fit.rx).toBeCloseTo(100, -1); expect(s.fit.ry).toBeCloseTo(55, -1); }
		const r = recognizeQuickShape(sample(rotate(ellipsePath(100, 55), 30), { noise: 1.5 }), PX1)!;
		expect(r.fit.kind).toBe('ellipse');
		if (r.fit.kind === 'ellipse') expect(Math.abs(deg(r.fit.angle))).toBeCloseTo(30, -1);
	});
	it('círculo ruidoso → círculo (ejes a < 8 %)', () => {
		const s = recognizeQuickShape(sample(ellipsePath(80, 76), { noise: 2, seed: 11 }), PX1)!;
		expect(s.fit).toMatchObject({ kind: 'ellipse', circle: true });
		if (s.fit.kind === 'ellipse') expect(s.fit.rx).toBe(s.fit.ry);
	});
	it('el sentido de giro de la mano se conserva', () => {
		const cw = recognizeQuickShape(sample(rectPath(200, 120)), PX1)!;
		const ccw = recognizeQuickShape(sample([...rectPath(200, 120)].reverse()), PX1)!;
		expect(cw.sign).toBe(-ccw.sign);
	});
});

describe('QuickShape · NO reconoce', () => {
	const none = (pts: Point[], o = PX1) => expect(recognizeQuickShape(pts, o)).toBeNull();
	it('letra O de rotulación (30 px)', () => none(sample(ellipsePath(10, 15), { gap: 3.2 })));
	it('letra l (30 px)', () => none(sample([{ x: 0, y: 0 }, { x: 1, y: 30 }], { gap: 3.2 })));
	it('una O grande con zoom lejano (40 px de mundo a ×0,5 = 20 px de pantalla)', () => none(sample(ellipsePath(20, 20)), { pxPerWorld: 0.5 }));
	it('letra D grande', () => {
		const d: P[] = [{ x: 0, y: 0 }, { x: 0, y: 200 }, ...Array.from({ length: 41 }, (_, i) => { const t = Math.PI / 2 - Math.PI * i / 40; return { x: 100 * Math.cos(t), y: 100 - 100 * Math.sin(t) }; })];
		none(sample(d, { noise: 1 }));
	});
	it('flecha (asta + punta en un trazo)', () => none(sample([{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 270, y: -25 }, { x: 300, y: 0 }, { x: 270, y: 25 }])));
	it('frase manuscrita con pausa al final («mmm»)', () => {
		const m: P[] = Array.from({ length: 121 }, (_, i) => ({ x: i * 2.5, y: -30 * Math.abs(Math.sin(i * Math.PI / 20)) }));
		none(sample(m, { gap: 3.5, noise: 0.5 }));
	});
	it('arco curvado (sagita del 15 %)', () => none(sample(Array.from({ length: 41 }, (_, i) => ({ x: i * 7.5, y: 0.15 * 300 * Math.sin(Math.PI * i / 40) })))));
	it('L', () => none(sample([{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 150, y: 200 }])));
	it('U', () => none(sample([{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 150, y: 200 }, { x: 150, y: 0 }])));
	it('triángulo', () => none(sample([{ x: 100, y: 0 }, { x: 200, y: 180 }, { x: 0, y: 180 }, { x: 100, y: 0 }], { noise: 1 })));
	it('garabato de ida y vuelta', () => none(sample([{ x: 0, y: 0 }, { x: 200, y: 4 }, { x: 0, y: 8 }, { x: 200, y: 12 }, { x: 4, y: 14 }])));
	it('espiral de dos vueltas', () => none(sample(Array.from({ length: 241 }, (_, i) => { const t = 4 * Math.PI * i / 240, r = 40 + 50 * i / 240; return { x: r * Math.cos(t), y: r * Math.sin(t) }; }))));
	it('zigzag', () => none(sample([{ x: 0, y: 0 }, { x: 60, y: 60 }, { x: 120, y: 0 }, { x: 180, y: 60 }, { x: 240, y: 0 }])));
	it('Blob (solo formas cerradas): una línea no es una forma', () => none(sample([{ x: 0, y: 0 }, { x: 300, y: 0 }]), { pxPerWorld: 1, closedOnly: true } as never));
});

describe('QuickShape · geometría de salida (§6.4)', () => {
	const maxGap = (p: P[]) => { let m = 0; for (let i = 1; i < p.length; i++) m = Math.max(m, Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y)); return m; };
	const rect = recognizeQuickShape(sample(rectPath(200, 120)), PX1)!;
	const ell = recognizeQuickShape(sample(ellipsePath(100, 55)), PX1)!;

	it.each([['rect', rect], ['elipse', ell]] as const)('%s: densificada a paso ≤ step', (_n, s) => {
		expect(maxGap(quickShapeOutline(s, { step: 3, seam: 'flat', overlap: 3 }))).toBeLessThanOrEqual(3 + 1e-9);
	});
	it('rectángulo: lados rectos y esquinas exactas (ningún punto fuera del contorno)', () => {
		if (rect.fit.kind !== 'rect') throw new Error();
		const out = quickShapeOutline(rect, { step: 4, seam: 'flat', overlap: 0 });
		const { cx, cy, w, h } = rect.fit;
		for (const q of out) expect(Math.min(Math.abs(Math.abs(q.x - cx) - w / 2), Math.abs(Math.abs(q.y - cy) - h / 2))).toBeLessThan(1e-9);
		for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) expect(out.some(q => Math.hypot(q.x - cx - sx * w / 2, q.y - cy - sy * h / 2) < 1e-9)).toBe(true);
	});
	it('costura «flat»: empieza y acaba en mitad de un lado, con solape de un segmento', () => {
		if (rect.fit.kind !== 'rect') throw new Error();
		const out = quickShapeOutline(rect, { step: 4, seam: 'flat', overlap: 4 });
		const { cy, h } = rect.fit;
		// The hand started on the top side (y = 0, x = 60): seam at its middle.
		expect(out[0].x).toBeCloseTo(100, 6); expect(out[0].y).toBeCloseTo(cy - h / 2, 6);
		const closing = out[out.length - 2], over = out[out.length - 1];
		expect(Math.hypot(closing.x - out[0].x, closing.y - out[0].y)).toBeLessThan(1e-9);
		expect(Math.hypot(over.x - out[0].x, over.y - out[0].y)).toBeCloseTo(4, 6);
	});
	it('costura «start» (Tapered): donde empezó la mano, sin solape, cerrada', () => {
		const out = quickShapeOutline(rect, { step: 4, seam: 'start', overlap: 0 });
		expect(out[0].x).toBeCloseTo(60, 6); expect(out[0].y).toBeCloseTo(0, 0);
		expect(Math.hypot(out[out.length - 1].x - out[0].x, out[out.length - 1].y - out[0].y)).toBeLessThan(1e-9);
	});
	it('elipse «flat»: costura en el extremo del eje menor', () => {
		if (ell.fit.kind !== 'ellipse') throw new Error();
		const out = quickShapeOutline(ell, { step: 3, seam: 'flat', overlap: 0 });
		expect(Math.abs(out[0].x - ell.fit.cx)).toBeLessThan(1e-6);
	});
	it('sigue el sentido de giro de la mano', () => {
		const area = (p: P[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0);
		const rev = recognizeQuickShape(sample([...rectPath(200, 120)].reverse()), PX1)!;
		expect(Math.sign(area(quickShapeOutline(rect, { step: 4, seam: 'flat', overlap: 0 })))).toBe(rect.sign);
		expect(Math.sign(area(quickShapeOutline(rev, { step: 4, seam: 'flat', overlap: 0 })))).toBe(rev.sign);
	});
});

describe('QuickShape · trazo en vivo (quickShapeStroke)', () => {
	const rect = recognizeQuickShape(sample(rectPath(200, 120)), PX1)!;
	const ell = recognizeQuickShape(sample(ellipsePath(100, 55)), PX1)!;
	// renderPathShape.ts paints a Tapered spine whose ends are < 0.15 apart as a TAP (a round dot): a closed loop
	// that ended exactly on its start came out as a dot (found with tools/quickshape/svgcheck.js).
	it.each(['tapered', 'ink', 'uniform'] as const)('%s cerrado: los extremos de la espina no coinciden (no es un toque)', (mode) => {
		for (const s of [rect, ell]) {
			const spine = quickShapeStroke(s, [], { tool: 'brush', brushMode: mode, currentBrushThickness: 8, isOrganicMode: false }, 0);
			expect(Math.hypot(spine[0].x - spine[spine.length - 1].x, spine[0].y - spine[spine.length - 1].y)).toBeGreaterThan(0.15);
		}
	});
	it('Tapered empezado justo en una esquina: el solape dobla la esquina, la espina no se cierra en un punto', () => {
		const corner: QuickShape = { ...rect, start: { x: 200, y: 0 } };
		const t = quickShapeStroke(corner, [], { tool: 'brush', brushMode: 'tapered', currentBrushThickness: 8, isOrganicMode: false }, 0);
		expect(Math.hypot(t[0].x - t[t.length - 1].x, t[0].y - t[t.length - 1].y)).toBeGreaterThan(0.15);
		for (let i = 1; i < t.length; i++) expect(Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y)).toBeGreaterThan(1e-9);
	});
	it('Tapered: costura donde empezó la mano; Ink: en mitad de un lado', () => {
		const t = quickShapeStroke(rect, [], { tool: 'brush', brushMode: 'tapered', currentBrushThickness: 8, isOrganicMode: false }, 0);
		const k = quickShapeStroke(rect, [], { tool: 'brush', brushMode: 'ink', currentBrushThickness: 8, isOrganicMode: false }, 0);
		expect(t[0].x).toBeCloseTo(60, 6);
		expect(k[0].x).toBeCloseTo(100, 6);
	});
});

describe('QuickShape · ajuste mientras se mantiene', () => {
	const line: QuickShape = { fit: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 200, y: 0 } }, start: { x: 0, y: 0 }, sign: 1 };
	const rect: QuickShape = { fit: { kind: 'rect', cx: 0, cy: 0, w: 200, h: 100, angle: 0, square: false }, start: { x: -40, y: -50 }, sign: 1 };
	const circ: QuickShape = { fit: { kind: 'ellipse', cx: 0, cy: 0, rx: 80, ry: 80, angle: 0, circle: true }, start: { x: 80, y: 0 }, sign: 1 };
	const grab = { x: 100, y: 50 }; // the pointer when the rectangle snapped: its corner
	const angOf = (q: QuickShape) => q.fit.kind === 'line' ? deg(Math.atan2(q.fit.b.y - q.fit.a.y, q.fit.b.x - q.fit.a.x)) : deg(q.fit.angle);

	it('sin salto: con el puntero donde estaba al engancharse, la forma no cambia', () => {
		expect(adjustQuickShape(rect, grab, grab)).toEqual(rect);
		expect(adjustQuickShape(line, { x: 200, y: 3 }, { x: 200, y: 3 })).toEqual(line);
	});
	it('línea: el inicio queda fijo y el final sigue al puntero (ángulo y longitud libres)', () => {
		const q = adjustQuickShape(line, { x: 200, y: 0 }, { x: 100, y: 150 });
		if (q.fit.kind !== 'line') throw new Error();
		expect(q.fit.a).toEqual({ x: 0, y: 0 });
		expect(q.fit.b.x).toBeCloseTo(100, 6); expect(q.fit.b.y).toBeCloseTo(150, 6);
	});
	it('cerradas: el centro es el pivote; girar el puntero 30° gira la forma 30°; alejarlo ×1,5 la escala ×1,5 sin deformar', () => {
		const r = Math.hypot(grab.x, grab.y), a0 = Math.atan2(grab.y, grab.x), a1 = a0 + 30 * Math.PI / 180;
		const q = adjustQuickShape(rect, grab, { x: 1.5 * r * Math.cos(a1), y: 1.5 * r * Math.sin(a1) });
		if (q.fit.kind !== 'rect') throw new Error();
		expect(q.fit.cx).toBe(0); expect(q.fit.cy).toBe(0);
		expect(deg(q.fit.angle)).toBeCloseTo(30, 6);
		expect(q.fit.w).toBeCloseTo(300, 6); expect(q.fit.h).toBeCloseTo(150, 6);
		// The seam's start turns and scales with it.
		expect(Math.hypot(q.start.x, q.start.y)).toBeCloseTo(1.5 * Math.hypot(rect.start.x, rect.start.y), 6);
	});
	// v3.26.112: no magnet. From a real snap (recognizer, with its straightening), any angle can be reached exactly,
	// and the first move starts from the straightened angle.
	it('sin imán · línea enderezada a 0° al engancharse: se deja a 2°, 43°, 88° y 91° exactos', () => {
		const hand = sample(rotate([{ x: 0, y: 0 }, { x: 300, y: 0 }], 2), { noise: 1, seed: 5 });
		const snap = recognizeQuickShape(hand, PX1)!;
		const from = hand[hand.length - 1];
		if (snap.fit.kind !== 'line') throw new Error('line expected');
		expect(angOf(snap)).toBeCloseTo(0, 9);
		const { a, b } = snap.fit, L = Math.hypot(b.x - a.x, b.y - a.y);
		for (const want of [2, 43, 88, 91]) {
			const r = want * Math.PI / 180;
			// The pointer moves by what the end has to move.
			const q = adjustQuickShape(snap, from, { x: from.x + a.x + L * Math.cos(r) - b.x, y: from.y + a.y + L * Math.sin(r) - b.y });
			expect(angOf(q)).toBeCloseTo(want, 9);
		}
		// First move, half a unit across: off 0° at once, by just that much.
		expect(angOf(adjustQuickShape(snap, from, { x: from.x, y: from.y + 0.5 }))).toBeCloseTo(deg(Math.atan2(0.5, L)), 9);
	});
	it.each(['rect', 'ellipse'] as const)('sin imán · %s enderezada a 0° al engancharse: se deja a 0,2°, 3° y 86° exactos, con escala libre', (want) => {
		const path = want === 'rect' ? rotate(rectPath(240, 140), 5, 120, 70) : rotate(ellipsePath(100, 55, 150, 100), 5, 150, 100);
		const hand = sample(path, { noise: 1, seed: 9 });
		const snap = recognizeQuickShape(hand, PX1)!;
		const from = hand[hand.length - 1];
		if (snap.fit.kind === 'line' || snap.fit.kind !== want) throw new Error(`${want} expected`);
		expect(snap.fit.angle).toBe(0);
		const { cx, cy } = snap.fit;
		const turned = (d: number, k: number) => {
			const a = Math.atan2(from.y - cy, from.x - cx) + d * Math.PI / 180, r = k * Math.hypot(from.x - cx, from.y - cy);
			return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
		};
		for (const d of [0.2, 3, 86]) {
			const q = adjustQuickShape(snap, from, turned(d, 1.013));
			if (q.fit.kind === 'line') throw new Error('closed expected');
			expect(deg(q.fit.angle)).toBeCloseTo(d, 9);
			const size = (f: typeof q.fit) => f.kind === 'rect' ? f.w : f.rx;
			expect(size(q.fit) / size(snap.fit)).toBeCloseTo(1.013, 9);
		}
	});
	it('un círculo sigue siendo círculo; un cuadrado, cuadrado', () => {
		const q = adjustQuickShape(circ, { x: 80, y: 0 }, { x: 0, y: 120 });
		if (q.fit.kind !== 'ellipse') throw new Error();
		expect(q.fit.rx).toBeCloseTo(120, 6); expect(q.fit.ry).toBeCloseTo(120, 6);
	});
});

describe('ADD_QUICKSHAPE · deshacer en dos pasos', () => {
	const hand = stroke('hand', 'ink', straight(0), 20);
	const shape = stroke('shape', 'ink', straight(1), 20);
	const s0 = base('ink', 20);
	const s1 = run(s0, { type: 'ADD_QUICKSHAPE', payload: { hand: [hand], shape: [shape] } });

	it('queda la forma, dos pasos de historial, documento sucio', () => {
		expect(s1.shapes.map(s => s.id)).toEqual(['shape']);
		expect(s1.history.length - s0.history.length).toBe(2);
		expect(s1.isDirty).toBe(true);
	});
	it('deshacer ×1 → el trazo a mano; ×2 → nada; rehacer ×2 → la forma', () => {
		const u1 = run(s1, { type: 'UNDO' });
		expect(u1.shapes.map(s => s.id)).toEqual(['hand']);
		const u2 = run(u1, { type: 'UNDO' });
		expect(u2.shapes).toEqual([]);
		expect(run(u2, { type: 'REDO' }, { type: 'REDO' }).shapes.map(s => s.id)).toEqual(['shape']);
	});
	it('el mismo `t` para la mano y la forma, y la semilla de Ink estampada', () => {
		const u1 = run(s1, { type: 'UNDO' });
		expect(u1.shapes[0].t).toBe(s1.shapes[0].t);
		expect(typeof s1.shapes[0].inkSeed).toBe('number');
	});
	it('con simetría: el par a mano y el par de la forma', () => {
		const s = run(s0, { type: 'ADD_QUICKSHAPE', payload: { hand: [hand, { ...hand, id: 'hand-m' }], shape: [shape, { ...shape, id: 'shape-m' }] } });
		expect(s.shapes.map(x => x.id)).toEqual(['shape', 'shape-m']);
		expect(run(s, { type: 'UNDO' }).shapes.map(x => x.id)).toEqual(['hand', 'hand-m']);
	});
});

// v3.26.111: Shift held / the «Forma perfecta» switch. Centre, rotation and size kept; a line keeps start and length.
describe('QuickShape · forma perfecta', () => {
	const start = { x: 0, y: 0 };
	it('rectángulo → cuadrado: mismo centro y giro, lado = media de los dos', () => {
		const sh: QuickShape = { fit: { kind: 'rect', cx: 10, cy: -5, w: 200, h: 120, angle: 0.3, square: false }, start, sign: 1 };
		const f = perfectQuickShape(sh).fit;
		expect(f).toMatchObject({ kind: 'rect', cx: 10, cy: -5, w: 160, h: 160, angle: 0.3, square: true });
	});
	it('elipse → círculo: mismo centro, radio = media de los dos', () => {
		const sh: QuickShape = { fit: { kind: 'ellipse', cx: 3, cy: 4, rx: 110, ry: 60, angle: -0.4, circle: false }, start, sign: -1 };
		expect(perfectQuickShape(sh).fit).toMatchObject({ kind: 'ellipse', cx: 3, cy: 4, rx: 85, ry: 85, circle: true });
	});
	it.each([[10.7, 15], [7.4, 0], [7.6, 15], [-52, -45], [97, 90], [173, 180]])('línea a %f° → %f°, mismo origen y longitud', (deg, want) => {
		const a = { x: 5, y: 7 }, L = 140, r = deg * Math.PI / 180;
		const sh: QuickShape = { fit: { kind: 'line', a, b: { x: a.x + L * Math.cos(r), y: a.y + L * Math.sin(r) } }, start, sign: 1 };
		const f = perfectQuickShape(sh).fit;
		if (f.kind !== 'line') throw new Error('line expected');
		expect(f.a).toEqual(a);
		expect(Math.hypot(f.b.x - a.x, f.b.y - a.y)).toBeCloseTo(L, 9);
		expect(Math.atan2(f.b.y - a.y, f.b.x - a.x) * 180 / Math.PI).toBeCloseTo(want, 9);
	});
	it('no se acumula: perfecta de la ajustada, y soltar Mayús devuelve la ajustada tal cual', () => {
		const sh: QuickShape = { fit: { kind: 'rect', cx: 0, cy: 0, w: 200, h: 100, angle: 0, square: false }, start: { x: 0, y: -50 }, sign: 1 };
		const adj = adjustQuickShape(sh, { x: 100, y: 50 }, { x: 150, y: 75 });
		const p = perfectQuickShape(adj).fit, f = adj.fit;
		if (p.kind !== 'rect' || f.kind !== 'rect') throw new Error('rect expected');
		expect([p.w, p.h, f.w, f.h].map(v => Math.round(v * 1e9) / 1e9)).toEqual([225, 225, 300, 150]);
	});
});
