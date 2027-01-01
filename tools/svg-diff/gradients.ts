// Colour of the SVG against Canvas in a layer with a gradient: every pixel of both, with its transparency. What paints the reference
// is what paints the layer in DRAW (renderPathShape, renderTextShape), on a transparent canvas: no paper, no grain of the ink.
import { buildSvg, svgBounds } from '../../src/components/strata/canvas/svgDocument';

import { projectorOf } from '../../src/components/strata/canvas/layerProjector';
import { layerLight, seenLight } from '../../src/components/strata/canvas/light';
import { SEEN_LIGHT } from '../../src/components/strata/canvas/seenLight';
import { renderPathShape, type PathShapeParams } from '../../src/components/strata/canvas/renderPathShape';
import { renderTextShape } from '../../src/components/strata/canvas/renderTextShape';
import { paintShapeRun } from '../../src/components/strata/canvas/renderShapeRun';
import { generateStrokeForMode } from '../../src/utils/strokeGenerators';
import { bakeTextTransform } from '../../src/utils/textTransform';
import type { LayerGradParams, Point, Shape } from '../../src/types/strataTypes';

seenLight.of = SEEN_LIGHT;

let seq = 0;
const shape = (points: Point[], color: string, extra: Partial<Shape> = {}): Shape => ({ id: `g${seq++}`, zIndex: 0, color, points, ...extra });
const round = (cx: number, cy: number, r: number, wave = 0): Point[] => Array.from({ length: 90 }, (_, i) => {
	const a = i * Math.PI / 45, far = r * (1 + wave * Math.sin(a * 5));
	return { x: cx + far * Math.cos(a), y: cy + far * Math.sin(a) };
});
const wavy = (x: number, y: number, long: number): Point[] => Array.from({ length: 30 }, (_, i) => ({ x: x + long * i / 29, y: y + 40 * Math.sin(i / 4) }));
const line = (mode: 'tapered' | 'uniform' | 'ink', spine: Point[], width: number, color: string, extra: Partial<Shape> = {}) =>
	shape(generateStrokeForMode(mode, spine, width), color, { brushMode: mode, brushThickness: width, originalPoints: spine, ...extra });
const erased = (points: Point[]) => shape(points, '#000000', { isEraser: true });
const words = (text: string, x: number, y: number, color: string, extra: Partial<Shape> = {}) => shape([{ x, y }], color, { type: 'text', text, font: 'mansion', align: 'center', fontSize: 90, ...extra });
const wide = (s: Shape, sx: number, sy: number): Shape => ({ ...s, ...bakeTextTransform(s, { rotation: 0, scale: 1, sx, sy, nonUniform: true }) });
const tap: Point[] = [{ x: 330, y: 240 }, { x: 330.1, y: 240.1 }];

const RED = '#d8433b', BLUE = '#2f5fa8', GREEN = '#3f9a6b', YELLOW = '#e5b93c';
export const SCENES: Readonly<Record<string, () => Shape[]>> = {
	formas: () => [
		shape(round(-180, -60, 190, 0.15), RED), line('tapered', wavy(-320, 210, 420), 46, BLUE), line('uniform', wavy(40, -220, 330), 34, GREEN),
		line('ink', wavy(60, 60, 300), 40, YELLOW), line('tapered', tap, 60, BLUE), line('uniform', tap.map(p => ({ x: p.x - 120, y: p.y })), 50, RED),
		shape(round(-60, 120, 130), GREEN, { isDrawBehind: true }),
	],
	borrado: () => [shape(round(0, 0, 260), RED), erased(round(-200, -190, 130)), erased(round(90, 60, 70)), line('uniform', wavy(-200, 290, 420), 60, BLUE), erased(round(0, 300, 50))],
	dentro: () => [shape(round(0, 0, 240), RED), shape(round(180, -90, 170), BLUE, { isDrawInside: true }), line('tapered', wavy(-300, 90, 560), 50, YELLOW, { isDrawInside: true }), erased(round(-150, 150, 80))],
	'dentro, a la vista': () => [shape(round(0, 0, 240), RED), ...[shape(round(330, -190, 330), BLUE), line('tapered', wavy(-700, 90, 1160), 90, YELLOW), line('uniform', wavy(-60, 170, 900), 50, GREEN)].map(s => ({ ...s, isDrawInside: true, seenLight: true as const })), erased(round(-150, 150, 80))],
	'dentro, a la vista, acoplada': () => [shape(round(-120, 0, 180), RED), ...[shape(round(140, 20, 190), BLUE), shape(round(260, 290, 250), YELLOW, { isDrawInside: true, seenLight: true }), erased(round(200, -80, 60))].map(s => ({ ...s, group: ['g'] }))],
	grupo: () => [shape(round(-120, 0, 180), RED), ...[shape(round(140, 20, 190), BLUE), shape(round(60, 90, 120), YELLOW, { isDrawInside: true }), erased(round(200, -80, 60))].map(s => ({ ...s, group: ['g'] }))],
	texto: () => [words('DIBUJO', 0, -150, RED), words('girado', 0, 40, BLUE, { rotation: 0.5, font: 'pharma' }), erased(round(60, -150, 40))],
	estirado: () => [wide(words('ANCHO', 0, -60, GREEN), 1.9, 1), words('fino', 0, 140, RED, { font: 'comic' })],
	vivo: () => [words('Привет', 0, 0, BLUE, { font: 'noir' }), wide(words('мир', 0, 140, RED, { font: 'noir' }), 1.6, 1)],
};
const base = { intensity: 0.7, gradType: 'solid' } as const;
export const LIGHTS: Readonly<Record<string, LayerGradParams | null>> = {
	'sin degradado': null,
	'lineal 90°': { ...base, angle: 90 },
	'lineal 30°': { ...base, angle: 30 },
	'radial': { ...base, angle: 90, radial: true },
	'radial descentrada': { ...base, angle: 90, radial: true, lightX: -0.55, lightY: -0.5 },
	'toda la capa, lineal': { ...base, angle: 30, whole: true },
	'toda la capa, radial': { ...base, angle: 90, whole: true, radial: true, lightX: -0.5, lightY: -0.4 },
	'Fade lineal': { ...base, gradType: 'fade', angle: 30 },
	'Fade radial': { ...base, gradType: 'fade', angle: 90, radial: true, lightX: -0.5, lightY: -0.4 },
	'Fade, toda la capa': { ...base, gradType: 'fade', angle: 90, whole: true },
};

const PX = 2;
export type GradientRow = { scene: string; light: string; mean: number; p99: number; max: number; black: number; defs: number; masks: number; svg: string; canvas: HTMLCanvasElement; image: HTMLCanvasElement };

function painted(shapes: Shape[], grad: LayerGradParams | null, ox: number, oy: number, w: number, h: number): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = w * PX;
	canvas.height = h * PX;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	const project = projectorOf((x, y, out) => { out.x = (x + ox) * PX; out.y = (y + oy) * PX; out.scale = PX; out.opacity = 1; });
	const how: PathShapeParams = { isPixelArt: false, pSize: 1, pixelArtSize: 4, layerRenderModes: { 0: grad ? 'grad' : 'flat' }, layerGradParams: grad ? { 0: grad } : {}, light: layerLight(shapes, grad ?? undefined, project), layer: shapes, w: canvas.width, h: canvas.height };
	paintShapeRun(ctx, shapes, (to, s) => { if (s.type === 'text') renderTextShape(to, s, s.points[0], project.point, 0, 0, how); else renderPathShape(to, s, s.points, project, 0, 0, how); });
	return canvas;
}

async function rasterized(svg: string): Promise<HTMLCanvasElement> {
	const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), image = new Image();
	image.src = url;
	await image.decode();
	const canvas = document.createElement('canvas');
	canvas.width = image.width * PX;
	canvas.height = image.height * PX;
	canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, canvas.width, canvas.height);
	URL.revokeObjectURL(url);
	return canvas;
}

/** Levels (0 to 255) between the two over a paper (255, white; 0, black), against the closest pixel next to it: edges do not count. */
function levels(a: HTMLCanvasElement, b: HTMLCanvasElement, paper: number): number[] {
	const { width: w, height: h } = a, read = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, w, h).data, p = read(a), q = read(b), out: number[] = [];
	const off = (i: number, j: number) => {
		let most = 0;
		for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs((p[i + c] - paper) * p[i + 3] - (q[j + c] - paper) * q[j + 3]) / 255);
		return most;
	};
	for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
		const i = (y * w + x) * 4;
		if (!p[i + 3] && !q[i + 3]) continue;
		let least = Infinity;
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) least = Math.min(least, off(i, i + (dy * w + dx) * 4));
		out.push(least);
	}
	return out.sort((u, v) => u - v);
}

export async function gradientRow(scene: string, light: string): Promise<GradientRow> {
	const shapes = SCENES[scene](), params = LIGHTS[light], { minX, minY } = svgBounds(shapes);
	const { svg } = await buildSvg(shapes, undefined, () => params);
	const image = await rasterized(svg), canvas = painted(shapes, params, 50 - minX, 50 - minY, image.width / PX, image.height / PX), off = levels(canvas, image, 255), black = levels(canvas, image, 0);
	return {
		scene, light, svg, canvas, image,
		mean: +(off.reduce((sum, v) => sum + v, 0) / off.length).toFixed(2), p99: +off[Math.floor(off.length * 0.99)].toFixed(1), max: +off[off.length - 1].toFixed(1), black: +black[Math.floor(black.length * 0.99)].toFixed(1),
		defs: (svg.match(/<(linear|radial)Gradient/g) ?? []).length, masks: (svg.match(/<(mask|clipPath)/g) ?? []).length,
	};
}
