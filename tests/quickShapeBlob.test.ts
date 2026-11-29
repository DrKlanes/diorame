// QuickShape with Blob (v3.26.113): the fill closes every stroke with the chord end → start, so three sides of a
// rectangle held still are a rectangle, and a «C» is still not an ellipse. Brush reads none of these differently.
import { describe, it, expect } from 'vitest';
import { recognizeQuickShape, adjustQuickShape, perfectQuickShape } from '../src/utils/quickShape';
import { sample, rotate, rectPath, ellipsePath, PX1, kind, deg, type P } from './helpers/quickShapeStrokes';

describe('QuickShape · Blob: el relleno cierra el trazo', () => {
	const BLOB = { pxPerWorld: 1, closedOnly: true };
	const SEEDS = [1, 2, 3, 5, 7, 11, 13, 17];
	/** Three sides: down h1, across w, back up h2. */
	const u = (w: number, h1: number, h2 = h1): P[] => [{ x: 0, y: 0 }, { x: 0, y: h1 }, { x: w, y: h1 }, { x: w, y: h1 - h2 }];
	/** `span` degrees of an ellipse's outline, centred on `mid` degrees. */
	const arc = (rx: number, ry: number, span: number, mid: number): P[] =>
		Array.from({ length: 121 }, (_, i) => { const t = (mid - span / 2 + span * i / 120) * Math.PI / 180; return { x: rx * Math.cos(t), y: ry * Math.sin(t) }; });
	const kinds = (path: P[], noise: number, o = BLOB) => [...new Set(SEEDS.map(seed => kind(recognizeQuickShape(sample(path, { noise, seed }), o))))];

	describe.each([0, 90, 180, 270, 20])('«U» abierta, girada %s°', turn => {
		it.each([['limpia', 0], ['a mano', 2.5]] as const)('%s → rectángulo 150×200, en los dos sentidos de giro', (_n, noise) => {
			for (const path of [u(150, 200), [...u(150, 200)].reverse()]) {
				for (const seed of SEEDS) {
					const s = recognizeQuickShape(sample(rotate(path, turn), { noise, seed }), BLOB);
					if (s?.fit.kind !== 'rect') throw new Error(`seed ${seed}: ${kind(s)}`);
					expect(Math.abs(Math.min(s.fit.w, s.fit.h) - 150)).toBeLessThan(8);
					expect(Math.abs(Math.max(s.fit.w, s.fit.h) - 200)).toBeLessThan(8);
					const off = Math.abs(deg(s.fit.angle) - (turn % 90));
					expect(Math.min(off, 90 - off)).toBeLessThan(3);
				}
			}
		});
		it('con Brush, la misma «U» sigue sin reconocerse', () => {
			for (const noise of [0, 2.5]) expect(kinds(rotate(u(150, 200), turn), noise, PX1 as typeof BLOB)).toEqual([null]);
		});
	});
	it.each([[200, 100], [300, 80], [80, 80], [60, 250]])('«U» de %s de base y %s de alto → rectángulo', (w, h) => {
		expect(kinds(u(w, h), 1)).toEqual(['rect']);
	});
	it('segundo brazo un 7 % corto (cierre a 6° del lado opuesto) → rectángulo, con la caja del brazo largo', () => {
		const s = recognizeQuickShape(sample(u(150, 200, 186), { noise: 1 }), BLOB)!;
		if (s.fit.kind !== 'rect') throw new Error('rect expected');
		expect(Math.max(s.fit.w, s.fit.h)).toBeCloseTo(200, -1);
	});

	it.each([0.5, 0.65, 0.75, 1.35])('«U» con el segundo brazo a ×%s del primero → no', f => {
		for (const turn of [0, 90, 180, 270]) expect(kinds(rotate(u(150, 200, 200 * f), turn), 1.5)).toEqual([null]);
	});
	it.each([-15, -10, 10, 15])('«U» con los dos brazos abocinados %s° → no (el cierre no mide como el lado opuesto)', d => {
		const t = 200 * Math.tan(d * Math.PI / 180);
		expect(kinds([{ x: -t, y: 0 }, { x: 0, y: 200 }, { x: 150, y: 200 }, { x: 150 + t, y: 0 }], 1.5)).toEqual([null]);
	});
	it.each([['L', [{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 150, y: 200 }]], ['L ancha', [{ x: 0, y: 0 }, { x: 0, y: 60 }, { x: 260, y: 60 }]], ['V', [{ x: 0, y: 0 }, { x: 80, y: 180 }, { x: 160, y: 0 }]],
		['tres lados de un triángulo', [{ x: 0, y: 0 }, { x: 50, y: 150 }, { x: 200, y: 150 }, { x: 170, y: 60 }]],
		['rectángulo con pausa a mitad del tercer lado', [{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 150, y: 200 }, { x: 150, y: 100 }]],
		['herradura de fondo redondo', [{ x: 0, y: 0 }, ...arc(50, 50, 180, 90).reverse().map(q => ({ x: q.x + 50, y: q.y + 100 })), { x: 100, y: 0 }]],
	] as const)('%s → no', (_n, path) => {
		for (const turn of [0, 90, 200]) expect(kinds(rotate([...path], turn), 1.5)).toEqual([null]);
	});

	// 120° of opening or more is never read, circle or oval. Below that the chord gets under the 25 % of the knob: measured,
	// a circle open 95° is still out and an oval open 95° at the end of its long axis is read as an ellipse.
	it.each([[100, 100], [100, 70], [60, 100], [100, 40]])('«C» y arcos de %s×%s (120° y 150° de abertura, media elipse, 90° y 120° de arco) → no', (rx, ry) => {
		for (const span of [240, 210, 180, 120, 90]) {
			for (const mid of [0, 90, 180, 270, 45]) expect([span, mid, ...kinds(arc(rx, ry, span, mid), 1.5)]).toEqual([span, mid, null]);
		}
	});
	it('«C» de círculo abierta 95° → no', () => {
		for (const mid of [0, 90, 180, 270, 45]) expect(kinds(arc(100, 100, 265, mid), 1.5)).toEqual([null]);
	});
	it('media elipse alargada, cortada por el eje corto (cuerda del 16 %) → no: la para el ajuste', () => {
		for (const mid of [0, 180]) expect(kinds(arc(200, 40, 180, mid), 1.5)).toEqual([null]);
	});
	it('arco plano → no', () => {
		expect(kinds(Array.from({ length: 41 }, (_, i) => ({ x: i * 7.5, y: 60 * Math.sin(Math.PI * i / 40) })), 1)).toEqual([null]);
	});
	it('círculo con 60° sin dibujar (extremos lejos, cuerda del 16 %) → círculo con Blob; con Brush, no', () => {
		for (const mid of [0, 135, 270]) {
			expect(kinds(arc(100, 100, 300, mid), 1.5)).toEqual(['ellipse']);
			expect(kinds(arc(100, 100, 300, mid), 1.5, PX1 as typeof BLOB)).toEqual([null]);
		}
	});
	it('extremos juntos o pasados del inicio: la misma forma con Blob que con Brush', () => {
		for (const path of [rectPath(200, 120), rectPath(260, 150, 0, 0, 60), ellipsePath(100, 55)]) {
			const hand = sample(path, { noise: 1.5, seed: 4 });
			expect(recognizeQuickShape(hand, BLOB)).toEqual(recognizeQuickShape(hand, PX1));
		}
	});
	it('desde una «U»: sin salto al ajustar y «Forma perfecta» → cuadrado', () => {
		const hand = sample(u(150, 200), { noise: 1 });
		const s = recognizeQuickShape(hand, BLOB)!;
		const still = adjustQuickShape(s, hand[hand.length - 1], hand[hand.length - 1]);
		if (still.fit.kind !== 'rect' || s.fit.kind !== 'rect') throw new Error('rect expected');
		for (const k of ['cx', 'cy', 'w', 'h', 'angle'] as const) expect(still.fit[k]).toBeCloseTo(s.fit[k], 9);
		expect(perfectQuickShape(s).fit).toMatchObject({ kind: 'rect', square: true });
	});
});
