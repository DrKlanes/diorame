// Drawings for the canvas core's checks (README.md), bundled and run by generate.mjs. Every stroke goes through the app's
// own commit (canvas/commitStroke.ts) and the real reducer, so outlines, spines and seeds are the ones a hand would leave.
import { deflateSync } from 'node:zlib';
import { appReducer } from '../../src/state/appReducer';
import { initialState } from '../../src/constants/initialState';
import { buildDiorData } from '../../src/utils/diorPayload';
import { DIOR_FORMAT_VERSION } from '../../src/utils/projectMeta';
import { buildStrokeShapes } from '../../src/components/strata/canvas/commitStroke';
import type { AppState, BrushMode, Point, Shape } from '../../src/types/strataTypes';
import type { Action } from '../../src/types/strataActions';

type P = { x: number; y: number };

// mulberry32: the same seed always gives the same scene.
const rng = (seed: number) => () => {
	seed |= 0; seed = seed + 0x6D2B79F5 | 0;
	let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
	t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const z = (layer: number) => layer * -150 || 0;
const round = (v: number) => Math.round(v * 100) / 100;

/** A curve sampled every ~4 px, with the pressure of a Pencil that presses in the middle. */
const curve = (f: (t: number) => P, from = 0, to = 1, gap = 4): Point[] => {
	const out: Point[] = [];
	let last: P | null = null;
	for (let i = 0; i <= 3000; i++) {
		const p = f(from + (to - from) * i / 3000);
		if (last && Math.hypot(p.x - last.x, p.y - last.y) < gap) continue;
		out.push({ x: round(p.x), y: round(p.y), pressure: round(0.3 + 0.6 * Math.sin(Math.PI * i / 3000)) });
		last = p;
	}
	return out;
};
const wander = (r: () => number, n: number, halfW: number, halfH: number): Point[] => {
	let x = (r() * 2 - 1) * halfW, y = (r() * 2 - 1) * halfH, a = r() * Math.PI * 2, turn = (r() - 0.5) * 0.08;
	const step = 3 + r() * 2.5, pts: Point[] = [];
	for (let i = 0; i < n; i++) {
		pts.push({ x: round(x), y: round(y), pressure: 0.5 });
		turn = Math.max(-0.12, Math.min(0.12, turn + (r() - 0.5) * 0.03));
		a += turn;
		x += Math.cos(a) * step; y += Math.sin(a) * step;
	}
	return pts;
};

let ids = 0;
const named = (shapes: Shape[]) => shapes.map(s => ({ ...s, id: `core-${ids++}` }));
const start = (layers: number): AppState => {
	ids = 0;
	// Without the switches of the Suavizado of the Pincel a stroke is the hand's, as before it: the files stay the ones the earlier versions were measured with.
	let s: AppState = { ...initialState, isWelcomeModalOpen: false, quickShapeEnabled: true, brushSmoothing: undefined as never };
	for (let i = 1; i < layers; i++) s = appReducer(s, { type: 'ADD_LAYER' });
	return appReducer(s, { type: 'SET_CURRENT_LAYER', payload: 0 });
};
const run = (s: AppState, ...actions: Action[]) => actions.reduce(appReducer, s);
type Pen = Partial<Pick<AppState, 'tool' | 'brushMode' | 'currentBrushThickness' | 'currentColorIndex' | 'blobSmoothing' | 'isDrawInside' | 'isDrawBehind' | 'isSymmetryEnabled'>>;
const draw = (s: AppState, layer: number, points: Point[], pen: Pen): AppState => {
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, { ...s, tool: 'brush', brushMode: 'ink', currentBrushThickness: 14, blobSmoothing: false, isDrawInside: false, isDrawBehind: false, isSymmetryEnabled: false, ...pen }, z(layer));
	return run(s, { type: 'ADD_SHAPES', payload: named(shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal]) });
};

const loop = (cx: number, cy: number, rx: number, ry: number, wobble = 0) => curve(t => ({ x: cx + (rx + wobble * Math.sin(t * 7)) * Math.cos(t), y: cy + (ry + wobble * Math.cos(t * 5)) * Math.sin(t) }), 0, Math.PI * 2 - 0.05, 5);
const wave = (x0: number, x1: number, y: number, amp: number, turns: number) => curve(t => ({ x: x0 + (x1 - x0) * t, y: y + amp * Math.sin(t * turns) }));

/** A small PNG written by hand: a gradient with a grid, so that any resampling shows; `alpha` leaves a round hole. */
function png(w: number, h: number, alpha: boolean): string {
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const o = y * (w * 4 + 1) + 1 + x * 4, line = x % 16 === 0 || y % 16 === 0;
		raw[o] = line ? 20 : 255 * x / w; raw[o + 1] = line ? 30 : 200 - 120 * y / h; raw[o + 2] = line ? 60 : 90 + 120 * y / h;
		raw[o + 3] = alpha && Math.hypot(x - w / 2, y - h / 2) < h / 4 ? 0 : 255;
	}
	const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
	const chunk = (type: string, data: Buffer) => {
		const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
		let c = 0xffffffff;
		for (const b of body) c = table[(c ^ b) & 255] ^ c >>> 8;
		out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
		return out;
	};
	const head = Buffer.alloc(13);
	head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
	return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64')}`;
}
const picture = (s: AppState, layer: number, id: string, cx: number, cy: number, w: number, h: number, turn: number, alpha: boolean): AppState => {
	const c = Math.cos(turn), k = Math.sin(turn);
	const points = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => ({ x: round(cx + x * c - y * k), y: round(cy + x * k + y * c) }));
	const shape: Shape = { id, type: 'image', points, color: '#c86432', zIndex: z(layer), image: { id, inks: [['#c86432', 1]] } };
	return { ...s, shapes: [...s.shapes, shape], images: { ...s.images, [id]: { src: png(192, 128, alpha), w: 192, h: 128 } } };
};
const words = (s: AppState, layer: number, x: number, y: number, content: string, extra: Partial<Shape>, color: number): AppState => ({
	...s, shapes: [...s.shapes, { id: `core-t${ids++}`, type: 'text', points: [{ x, y }], color: s.palette[color], zIndex: z(layer), text: content, font: 'noir', align: 'left', fontSize: 40, rotation: 0, isDrawInside: false, isDrawBehind: false, ...extra }],
});

const file = (name: string, s: AppState, extra: Record<string, unknown> = {}) => {
	const now = '2026-01-01T10:00:00.000Z';
	const data = buildDiorData({ ...s, projectName: name }, name, { projectId: name, version: 0, createdAt: now, updatedAt: now, derivedFrom: null, formatVersion: DIOR_FORMAT_VERSION, shapeCount: s.shapes.length, thumbnail: null });
	// Creation times are the clock's: the same drawing must be the same file.
	return { name, data: { ...data, shapes: data.shapes.map((sh, i) => ({ ...sh, t: 1767261600000 + i * 1000 })), ...extra } };
};

/** One of everything the canvas knows how to paint, over six layers. */
export function everything() {
	let s = start(6);
	// 0 · pictures, one opaque and one with a hole, and a uniform line under and over them.
	s = draw(s, 0, wave(-560, 560, -40, 90, 7), { brushMode: 'uniform', currentBrushThickness: 22, currentColorIndex: 5 });
	s = picture(s, 0, 'core-picture', -330, -190, 330, 220, 0.12, false);
	s = picture(s, 0, 'core-cutout', 340, 210, 300, 200, -0.3, true);
	s = draw(s, 0, wave(-540, 200, -200, 30, 9), { brushMode: 'uniform', currentBrushThickness: 6, currentColorIndex: 1 });
	// 1 · Blobs: plain, smoothed, one painted inside and one behind; this layer is in gradient.
	s = draw(s, 1, loop(-150, 130, 190, 120, 18), { tool: 'blob', currentColorIndex: 8 });
	s = draw(s, 1, loop(220, -120, 150, 150, 26), { tool: 'blob', blobSmoothing: true, currentColorIndex: 11 });
	s = draw(s, 1, loop(-60, 60, 150, 60), { tool: 'blob', isDrawInside: true, currentColorIndex: 3 });
	s = draw(s, 1, loop(120, 60, 170, 130, 12), { tool: 'blob', blobSmoothing: true, isDrawBehind: true, currentColorIndex: 14 });
	// 2 · Fluido, with its mirror, a dot, and the eraser through them.
	s = draw(s, 2, curve(t => ({ x: 60 + 380 * t, y: -300 + 260 * t + 60 * Math.sin(t * 8) })), { brushMode: 'tapered', currentBrushThickness: 34, isSymmetryEnabled: true, currentColorIndex: 2 });
	s = draw(s, 2, wave(-420, 420, 250, 40, 12), { brushMode: 'tapered', currentBrushThickness: 18, currentColorIndex: 6 });
	s = draw(s, 2, [{ x: 0, y: 330, pressure: 0.5 }], { brushMode: 'tapered', currentBrushThickness: 40, currentColorIndex: 9 });
	s = draw(s, 2, curve(t => ({ x: -380 + 700 * t, y: -260 + 540 * t })), { tool: 'eraser', currentBrushThickness: 26 });
	// 3 · Tinta: thick, thin, a spiral, sharp corners, a mirrored pair, a dot, and the smoothed eraser.
	s = draw(s, 3, wave(-560, 560, -330, 40, 9), { currentBrushThickness: 28, currentColorIndex: 0 });
	s = draw(s, 3, curve(t => ({ x: -330 + (18 + 15 * t) * Math.cos(t), y: 140 + (18 + 15 * t) * Math.sin(t) }), 0, 11), { currentBrushThickness: 15, currentColorIndex: 4 });
	s = draw(s, 3, [[60, 210], [150, 120], [240, 215], [330, 118], [420, 212]].flatMap(([x, y], i, all) => i ? curve(t => ({ x: all[i - 1][0] + (x - all[i - 1][0]) * t, y: all[i - 1][1] + (y - all[i - 1][1]) * t })).slice(1) : [{ x, y, pressure: 0.5 }]), { currentBrushThickness: 20, currentColorIndex: 10 });
	s = draw(s, 3, wave(40, 520, 20, 26, 14), { currentBrushThickness: 5, isSymmetryEnabled: true, currentColorIndex: 7 });
	s = draw(s, 3, [{ x: 480, y: -200, pressure: 0.6 }], { currentBrushThickness: 36, currentColorIndex: 4 });
	s = draw(s, 3, curve(t => ({ x: -500 + 900 * t, y: -340 + 60 * Math.sin(t * 5) })), { tool: 'eraser', blobSmoothing: true, currentBrushThickness: 14 });
	// 4 · Lines painted inside and behind, in a layer that fades.
	s = draw(s, 4, loop(-380, 280, 130, 90, 10), { tool: 'blob', currentColorIndex: 12 });
	s = draw(s, 4, wave(-540, -220, 280, 50, 11), { brushMode: 'ink', currentBrushThickness: 24, isDrawInside: true, currentColorIndex: 1 });
	s = draw(s, 4, wave(-540, -200, 320, 30, 6), { brushMode: 'uniform', currentBrushThickness: 30, isDrawBehind: true, currentColorIndex: 13 });
	// 5 · Texts: the five fonts, the three alignments, turned, stretched and mirrored.
	s = words(s, 5, -540, 380, 'Diorame núcleo', {}, 0);
	s = words(s, 5, 0, -380, 'dos líneas\ncentradas', { font: 'mansion', align: 'center', fontSize: 34 }, 3);
	s = words(s, 5, 540, 340, 'a la derecha', { font: 'pharma', align: 'right', fontSize: 30, rotation: 0.25, textMatrix: [Math.cos(0.25), Math.sin(0.25), -Math.sin(0.25), Math.cos(0.25)] }, 6);
	s = words(s, 5, 300, -260, 'POW', { font: 'comic', fontSize: 70, textMatrix: [1.4, 0.2, -0.3, 0.8] }, 2);
	s = words(s, 5, -420, -60, 'espejo', { font: 'dungeons', fontSize: 44, textMatrix: [-1, 0, 0, 1] }, 9);
	s = run(s, { type: 'SET_CURRENT_LAYER', payload: 0 });
	return file('nucleo-todo', s, {
		layerRenderModes: { 1: 'grad', 4: 'grad' },
		layerGradParams: { 1: { angle: 60, intensity: 0.5, gradType: 'solid' }, 4: { angle: 200, intensity: 0.7, gradType: 'fade' } },
		cinematicType: 'arc', tool: 'brush', brushMode: 'ink', currentBrushThickness: 14,
	});
}

/** `strokes` of every kind over six layers (or `layers`), as a loaded drawing has them: the load for measuring. */
export function load(name: string, strokes: number, layers = 6) {
	const r = rng(strokes * 31 + 7), modes: BrushMode[] = ['ink', 'ink', 'ink', 'tapered', 'uniform'];
	const base = start(layers), shapes: Shape[] = [];
	for (let i = 0; i < strokes; i++) {
		const layer = Math.floor(i * layers / strokes), dice = r();
		const pen: Pen = { currentColorIndex: Math.floor(r() * 23), currentBrushThickness: Math.round(5 + r() * 22), brushMode: modes[Math.floor(r() * modes.length)] };
		const cx = (r() * 2 - 1) * 520, cy = (r() * 2 - 1) * 340, size = 20 + r() * 70;
		let points = wander(r, 40 + Math.floor(r() * 90), 600, 400);
		if (dice < 0.12) { pen.tool = 'blob'; pen.blobSmoothing = dice < 0.06; points = loop(cx, cy, size, size * 0.8, 6); }
		else if (dice < 0.15) { pen.tool = 'eraser'; points = wander(r, 30, 600, 400); }
		else if (dice < 0.18) pen.isDrawInside = true;
		else if (dice < 0.21) pen.isDrawBehind = true;
		const made = buildStrokeShapes(points, { ...base, tool: 'brush', blobSmoothing: false, isDrawInside: false, isDrawBehind: false, isSymmetryEnabled: false, ...pen } as AppState, z(layer)).shapeOriginal;
		// The app keeps full floats; the file is a tool's, and rounded to a hundredth it weighs a third.
		shapes.push({ ...made, id: `core-${i}`, points: made.points.map(p => ({ x: round(p.x), y: round(p.y) })) });
	}
	return file(name, { ...run(base, { type: 'ADD_SHAPES', payload: shapes }) }, { cinematicType: 'arc', tool: 'brush', brushMode: 'ink', currentBrushThickness: 14 });
}
