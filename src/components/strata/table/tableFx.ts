// Diorame's effects that go to the table: grunge (on the ink only), wiggle and particles. The viewer's functions and values
// (viewer/viewerFxDraw.ts), except grunge, stronger and slower on purpose: on a real table it is seen from afar.
import { createParticles } from '../canvas/renderParticles';
import { shapeWiggle } from '../canvas/shapeWiggle';
import { stateOf, type DiorProject } from '../canvas/diorRender';
import { viewerFxWith, type ViewerFx } from '../../../utils/viewerFx';
import type { TableScene } from './bakeTable';
import type { Layout } from './tableLayout';

/** What goes to the table: the viewer's choice of effects, and the shadow. */
export type TablePick = { grunge: boolean; wiggle: boolean; particles: boolean; shadow: boolean };
export type Motes = NonNullable<ViewerFx['particles']>;
/** The values of the drawing (its FX panel), whatever is on or off now. */
export type FxOf = { grunge: number; motes: Motes };
export function fxOf(project: DiorProject): FxOf {
	const s = stateOf(project), fx = viewerFxWith(s, { grunge: true, particles: true, wiggle: true, vignette: false });
	const g = fx.grunge ?? 0.5;
	return { grunge: g >= 0.8 ? 0.65 : 0.35, motes: fx.particles! };   // postProcessing.ts, applyGrunge; its lightest level is lost on a table
}

/** One loop of everything that moves: an iPad file repeats its only animation, so all of it has to close at once. */
export const LOOP = 12, WIGGLE_FPS = 4, GRUNGE_STEP = 0.4;
const shift = { x: 0, y: 0 };
/** A layer's wiggle at a step, as a share of the drawing's long side (CINEMA's middle level on an 800 px picture). */
export function wiggleAt(layerIndex: number, step: number): { x: number; y: number } {
	shapeWiggle(`layer-${layerIndex}`, step % (LOOP * WIGGLE_FPS), 0.5, 1, false, 1, shift, true);
	return { x: shift.x / 800, y: shift.y / 800 };
}

/** Where the grunge picture lies on a layer: it covers the whole drawing, turned differently for each layer and step.
 *  Returns canvas-like a b c d e f, from the picture's pixels (centred) to drawing units. */
export function grungePlace(box: TableScene['box'], picture: { width: number; height: number }, layerIndex: number, step: number) {
	const rand = (n: number) => { const x = Math.sin((step + layerIndex * 7) * 123.456 + n) * 10000; return x - Math.floor(x); };
	const diag = Math.hypot(box.w, box.h), k = diag * 1.3 / Math.min(picture.width, picture.height), a = rand(1) * Math.PI * 2, spare = diag * 0.13;
	const fx = k * (rand(4) > 0.5 ? 1 : -1), fy = k * (rand(5) > 0.5 ? 1 : -1);
	return [Math.cos(a) * fx, Math.sin(a) * fx, -Math.sin(a) * fy, Math.cos(a) * fy, box.x + box.w / 2 + (rand(2) - 0.5) * 2 * spare, box.y + box.h / 2 + (rand(3) - 0.5) * 2 * spare] as const;
}
/** A mote drifts in a straight line, once per loop, and is born and dies with size 0: that is where it jumps back. */
export type Mote = { x: number; y: number; z: number; dx: number; dy: number; r: number; grey: number; phase: number; outline: [number, number][] };
const FADE = 1 / 14;
export function motesOf(l: Layout, m: Motes, count: number): Mote[] {
	const side = Math.max(l.width, l.height), unit = side / 1400, W = l.width + side * 0.25, H = l.height + side * 0.12, D = l.depth + side * 0.35;
	return createParticles(count).map((p, i) => {
		const turn = p.rotation, c = Math.cos(turn), s = Math.sin(turn);
		const raw: [number, number][] = m.type === 'circle' ? Array.from({ length: 14 }, (_, k) => [Math.cos(k * Math.PI / 7), Math.sin(k * Math.PI / 7)])
			: m.type === 'square' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : p.strokeShape.map(q => [q.x, q.y]);
		return {
			x: p.x / 3000 * W, y: H / 2 + p.y / 2000 * H, z: (p.z / 2500 + 0.5) * D,
			dx: p.vx * side * 0.5, dy: p.vy * side * 0.5 + side * 0.03, r: p.r * m.size * unit,
			grey: (p.shade < 0.5 ? Math.floor(p.shade * 4) * 30 : 195 + Math.floor((p.shade - 0.5) * 4) * 40) / 255,
			phase: (i * 0.618034) % 1,
			outline: raw.map(([x, y]) => [x * c - y * s, x * s + y * c]),
		};
	});
}
export function moteAt(m: Mote, t: number) {
	const u = (t / LOOP + m.phase) % 1;
	return { x: m.x + m.dx * (u - 0.5), y: Math.max(m.r, m.y + m.dy * (u - 0.5)), size: Math.max(0.0001, Math.min(1, u / FADE, (1 - u) / FADE)) };
}
/** The moments at which a mote changes pace: between them it is a straight line, so the file needs nothing else. */
export function moteTimes(m: Mote): number[] {
	const at = [-m.phase + FADE, 1 - m.phase - FADE, 1 - m.phase - 0.0001, 1 - m.phase, 1 - m.phase + FADE].map(u => u * LOOP).filter(t => t > 0 && t < LOOP);
	return [0, ...at, LOOP];
}
export const moteCount = (m: Motes) => Math.round(40 + 70 * m.intensity);
