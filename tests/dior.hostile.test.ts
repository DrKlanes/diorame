/// <reference types="node" />
// A .dior can come from someone else («Enviar al móvil», «Compartir → Diorame»): what a file may ask of the device that
// opens it (v3.31.50, external audit). Damaged files: dior.damaged.test.ts. A drawing Diorame wrote passes untouched.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '../src/constants/initialState';
import { MAX_LAYERS } from '../src/constants/layers';
import { getLayerBoundingBox } from '../src/components/strata/canvas/transformUtils';
import { fontKeyOf } from '../src/utils/textLayout';
import { planeOf, safeColor } from '../src/utils/safeFields';
import { run } from './helpers/fixtures';
import type { AppState, Shape } from '../src/types/strataTypes';

const load = (payload: unknown): AppState => run(initialState, { type: 'LOAD_PROJECT', payload: payload as never });
const square = (size: number, more: object = {}) => ({ id: 's', color: '#bd301e', zIndex: 0, points: [{ x: 0, y: 0 }, { x: size, y: 0 }, { x: size, y: size }], ...more });
/** As a file: JSON can say Infinity (`1e999`), an object literal through JSON.stringify cannot. */
const fromText = (text: string) => load(JSON.parse(text));

afterEach(() => { vi.unstubAllGlobals(); });

describe('un dibujo de Diorame se lee igual que siempre', () => {
	it.each(['public/examples/diorame_onboarding.dior', 'public/viewer/diorama-3d.json', 'public/viewer/nazgul.json', 'public/viewer/verbena.json', 'public/viewer/noel.json', 'public/viewer/london.json', 'tools/svg-diff/fixtures/text-legacy-v3.17.55.dior'])('%s: formas, capas y cámara, tal cual', file => {
		const raw = JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'));
		const s = load(raw);
		expect(s.shapes).toHaveLength(raw.shapes.length);
		const fields = ['color', 'zIndex', 'points', 'text', 'fontSize', 'font', 'rotation', 'textMatrix', 'brushThickness'] as const;
		s.shapes.forEach((shape, i) => { for (const f of fields) if (f in raw.shapes[i]) expect(shape[f]).toEqual(raw.shapes[i][f]); });
		for (const f of ['totalLayers', 'focalLength', 'viewZoomOffset', 'layerSpacingFactor', 'cinematicSpeed'] as const) if (f in raw) expect(s[f]).toBe(raw[f]);
		for (const [k, v] of Object.entries(raw.postProcessing)) if (typeof v === 'number' && k in s.postProcessing) expect((s.postProcessing as Record<string, unknown>)[k]).toBe(v);
	});
});

describe('lo que un archivo no puede pedir', () => {
	it('más planos que capas hay: cada uno cuesta una pasada', () => {
		const s = load({ shapes: Array.from({ length: 300 }, (_, i) => square(10, { id: `s${i}`, zIndex: -i * 37 })), totalLayers: 10 });
		expect(s.shapes).toHaveLength(300);
		expect(new Set(s.shapes.map(x => x.zIndex)).size).toBeLessThanOrEqual(MAX_LAYERS);
		expect(planeOf(-450)).toBe(-450);
		expect(planeOf(-1e12)).toBe(-(MAX_LAYERS - 1) * 150);
	});

	it('coordenadas donde no se puede dibujar: esa forma se deja fuera', () => {
		expect(fromText(`{"shapes":[${JSON.stringify(square(1e300))},${JSON.stringify(square(50))},{"id":"i","color":"#000","zIndex":0,"points":[{"x":1e999,"y":0}]}]}`).shapes).toHaveLength(1);
	});

	it('un lienzo del tamaño de sus puntos para medir la tinta: la medida se hace reducida y sale donde debe', () => {
		const made: { width: number; height: number }[] = [];
		const ctx = (canvas: { width: number; height: number }) => {
			let xs: number[] = [], ys: number[] = [];
			return {
				beginPath() { xs = []; ys = []; }, closePath() {}, drawImage() {},
				moveTo(x: number, y: number) { xs.push(x); ys.push(y); }, lineTo(x: number, y: number) { xs.push(x); ys.push(y); },
				fill() {},
				// Only its corners are painted: the first and last pixel of the shape.
				getImageData(_x: number, _y: number, w: number, h: number) {
					if (w * h > 4096 * 4096 * 1.01) throw new Error(`lienzo de ${w} × ${h}`);
					const data = new Uint8Array(w * h * 4);
					const put = (x: number, y: number) => { data[(Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4 + 3] = 255; };
					put(Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)));
					put(Math.ceil(Math.max(...xs)) - 1, Math.ceil(Math.max(...ys)) - 1);
					return { data, width: canvas.width };
				},
			};
		};
		vi.stubGlobal('document', { createElement: () => { const c = { width: 0, height: 0, getContext: () => ctx(c) }; made.push(c); return c; } });

		// A normal layer: at its size, exact.
		expect(getLayerBoundingBox([square(3000) as Shape])).toMatchObject({ minX: 0, minY: 0, maxX: 2999, maxY: 2999 });
		expect(made[0]).toMatchObject({ width: 3200, height: 3200 });
		// One of 165 bytes that asked for 1 GB.
		const big = getLayerBoundingBox([square(16000) as Shape])!;
		expect(made[1].width * made[1].height).toBeLessThanOrEqual(4096 * 4096 * 1.01);
		for (const [got, wanted] of [[big.minX, 0], [big.minY, 0], [big.maxX, 15999], [big.maxY, 15999]]) expect(Math.abs(got - wanted)).toBeLessThanOrEqual(5);
		const huge = getLayerBoundingBox([square(1e7) as Shape])!;
		expect(Math.abs(huge.maxX - 1e7)).toBeLessThan(1e7 * 0.001);
	});

	it('escribir en el SVG que se exporta: el color es un color', () => {
		const [shape] = load({ shapes: [square(10, { color: '"/><script>alert(1)</script><path fill="' })] }).shapes;
		expect(shape.color).toBe('#000000');
		for (const good of ['#8d0000', '#ABC', 'rgb(1, 2, 3)', 'rgba(0,0,0,0.5)', 'black']) expect(safeColor(good)).toBe(good);
		for (const bad of ['red"', '<a>', 'a&b', 9, null, 'x'.repeat(65)]) expect(safeColor(bad)).toBe('#000000');
	});

	it('números que no lo son, o sin fin: el valor de fábrica', () => {
		const s = fromText(`{"shapes":[${JSON.stringify(square(10))}],"totalLayers":3.7,"focalLength":1e999,"layerSpacingFactor":1e999,"viewZoomOffset":"x","cinematicSpeed":null,
			"activePaletteId":{"a":1},"layerGradParams":{"0":{"angle":"x","intensity":{}}},"postProcessing":{"pixelArtSize":"a","grain":{},"focusDist":null},"pointOfInterest":{"x":1e999,"y":0,"z":0}}`);
		expect(s.totalLayers).toBe(3);
		for (const n of [s.focalLength, s.layerSpacingFactor, s.viewZoomOffset, s.cinematicSpeed, s.layerGradParams[0].angle, s.layerGradParams[0].intensity]) expect(Number.isFinite(n)).toBe(true);
		expect(s.postProcessing).toMatchObject({ pixelArtSize: initialState.postProcessing.pixelArtSize, grain: initialState.postProcessing.grain, focusDist: initialState.postProcessing.focusDist });
		expect(s.activePaletteId).toBe('primary');
		expect(s.pointOfInterest).toBeNull();
	});

	it('un texto que no es texto, o con una letra que no existe', () => {
		const [shape] = load({ shapes: [square(10, { type: 'text', text: 5, fontSize: -1, textMatrix: [1e300, 0, 0, 1e300] })] }).shapes;
		for (const f of ['text', 'fontSize', 'textMatrix']) expect(f in shape).toBe(false);
		for (const name of ['constructor', '__proto__', 'toString', 'nada', undefined]) expect(fontKeyOf(name)).toBe('pharma');
		expect(fontKeyOf('noir')).toBe('noir');
	});

	it('cientos de imágenes: entran las que caben en un dibujo', () => {
		const image = (i: number) => square(10, { id: `s${i}`, type: 'image', points: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }], image: { id: `i${i}`, inks: [['#ff0000', 1]] } });
		const images = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`i${i}`, { src: 'data:image/png;base64,AAAA', w: 10, h: 10 }]));
		const s = load({ shapes: Array.from({ length: 200 }, (_, i) => image(i)), images });
		expect(Object.keys(s.images)).toHaveLength(40);
		expect(s.shapes).toHaveLength(40);
	});
});

describe('una imagen que pesa poco y descodificada no cabe', () => {
	it('se mira su tamaño real antes de descodificarla; el que declara el archivo no cuenta', async () => {
		const decoded: string[] = [];
		const sizes: Record<string, number> = { 'data:small': 2048, 'data:bomb': 8000 };
		vi.stubGlobal('Image', class {
			onload: (() => void) | null = null; onerror: (() => void) | null = null; naturalWidth = 0; naturalHeight = 10; url = '';
			set src(v: string) { this.url = v; this.naturalWidth = sizes[v]; queueMicrotask(() => this.onload?.()); }
			decode() { decoded.push(this.url); return Promise.resolve(); }
		});
		const { decodeImages, readyImage } = await import('../src/utils/imageAssets');
		await decodeImages({ small: { src: 'data:small', w: 10, h: 10 }, bomb: { src: 'data:bomb', w: 10, h: 10 } });
		expect(decoded).toEqual(['data:small']);
		expect(readyImage('small')).not.toBeNull();
		expect(readyImage('bomb')).toBeNull();
	});
});
