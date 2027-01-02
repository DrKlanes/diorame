// «Bajo la línea», painted: the stroke under the pen shows already in the place it will have (underOrder.ts). What is under it and what
// is over it are kept as pictures of the layer, so each frame costs one or two copies more than any other stroke. They are made when
// the stroke begins to touch something, and again when that changes its place.
//
// What is over it goes in runs of shapes that do the same to what is below them: all the lines at once, all that an eraser took at
// once. Each one laid that way is the same as its shapes one by one.
import type { AppState, Shape } from '../../../types/strataTypes';
import { mirrorOf } from '../../../utils/symmetryAxis';
import { paintShapeRun } from './renderShapeRun';
import { PEN, type LiveLayer, type UnderLine } from './underLine';
import { putUnder, type Touch } from './underOrder';
import { colours, touchesOf } from './underTouch';

type Ctx = CanvasRenderingContext2D;
type Kind = 'over' | 'inside' | 'behind' | 'eraser';
type Step =
	| { lay: GlobalCompositeOperation; picture: HTMLCanvasElement }
	/** Few of them, or no room for more pictures: painted on every frame. */
	| { shapes: Shape[]; depth: number }
	| { halves: number[] }
	| { group: Step[] };

/** How each kind of run is laid on what there is: what an eraser took, by what it left. */
const LAY: Record<Kind, GlobalCompositeOperation> = { over: 'source-over', inside: 'source-atop', behind: 'destination-over', eraser: 'destination-in' };
/** Pictures at once, at most, each as big as the view, and the fewest shapes that are worth one. */
const PICTURES = 5, WORTH = 4;
/** Ms without painting after which the canvases are given back. */
const IDLE = 4000;

const sheets: Ctx[] = [], groups: Ctx[] = [];
let used = 0, idle: ReturnType<typeof setTimeout> | undefined;
/** The whole stroke of this frame, painted apart for its halves to be taken from it. */
let whole: Ctx | null = null;
let kept: { from: Shape[]; key: string; grads: unknown[]; steps: Step[]; layer: Shape[] } | null = null;

function giveBack(): void {
	kept = null;
	// forEach goes past a hole: the first of `groups` is the whole stroke, which a layer with groups may never have needed.
	for (const pool of [sheets, groups]) { pool.forEach(({ canvas }) => { canvas.width = canvas.height = 0; }); pool.length = 0; }
}
function clean(pool: Ctx[], i: number, w: number, h: number): Ctx {
	const ctx = pool[i] ??= document.createElement('canvas').getContext('2d')!;
	if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; }
	else { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h); }
	return ctx;
}

const halfOf = (s: Shape): number => (s.id.startsWith(PEN) ? Number(s.id.slice(PEN.length)) : -1);
const kindOf = (s: Shape, depth: number): Kind => (s.group?.[depth] !== undefined ? 'over' : s.isEraser ? 'eraser' : s.isDrawBehind ? 'behind' : s.isDrawInside ? 'inside' : 'over');

/** The layer with the stroke in it, as what has to be laid on each frame. */
function stepsOf(shapes: Shape[], depth: number, w: number, h: number, paint: LiveLayer['paint']): Step[] {
	const steps: Step[] = [], hasPen = (from: number, to: number) => shapes.slice(from, to).some(s => halfOf(s) >= 0);
	const endOf = (i: number) => {
		const id = shapes[i].group?.[depth];
		let end = i + 1;
		if (id !== undefined) while (end < shapes.length && shapes[end].group?.[depth] === id) end++;
		return end;
	};
	const add = (run: Shape[], kind: Kind) => {
		if ((run.length < WORTH && steps.length) || used >= PICTURES) { steps.push({ shapes: run, depth }); return; }
		const ctx = clean(sheets, used++, w, h);
		if (kind === 'eraser') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
		paintShapeRun(ctx, kind === 'inside' ? run.map(s => ({ ...s, isDrawInside: false })) : run, paint, depth);
		steps.push({ lay: LAY[kind], picture: ctx.canvas });
	};
	for (let i = 0; i < shapes.length;) {
		const half = halfOf(shapes[i]);
		let end = endOf(i);
		if (half >= 0 && end === i + 1 && shapes[i].group?.[depth] === undefined) {
			const last = steps.at(-1);
			if (last && 'halves' in last) last.halves.push(half);
			else steps.push({ halves: [half] });
		} else if (hasPen(i, end)) {
			steps.push({ group: stepsOf(shapes.slice(i, end), depth + 1, w, h, paint) });
		} else {
			// Under the stroke, all of it is one picture, whatever it does.
			const isUnder = !steps.length, kind = kindOf(shapes[i], depth);
			while (end < shapes.length && !hasPen(end, endOf(end)) && (isUnder || kindOf(shapes[end], depth) === kind)) end = endOf(end);
			add(shapes.slice(i, end), isUnder ? 'over' : kind);
		}
		i = end;
	}
	return steps;
}

/** The same state for a stroke that is painted apart first. */
const plain = new WeakMap<AppState, AppState>();
function apart(state: AppState): AppState {
	let s = plain.get(state);
	if (!s) plain.set(state, s = { ...state, isDrawInside: false });
	return s;
}

/** One half of a symmetric stroke whose other half is somewhere else, or nowhere: what of the stroke is on its side of the axis. */
function paintHalf(ctx: Ctx, half: number, { state, points, project, stroke }: LiveLayer): void {
	const { width: w, height: h } = ctx.canvas, { point } = mirrorOf(state)!;
	if (!whole) stroke(whole = clean(groups, 0, w, h), apart(state), kept?.layer);
	const x = points.reduce((n, p) => n + p.x, 0) / points.length, y = points.reduce((n, p) => n + p.y, 0) / points.length, q = point({ x, y });
	const mine = half ? q : { x, y }, other = half ? { x, y } : q, a = project.point(mine.x, mine.y), b = project.point(other.x, other.y);
	const d = Math.hypot(a.x - b.x, a.y - b.y), nx = (a.x - b.x) / d, ny = (a.y - b.y) / d, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, far = 2 * (w + h);
	ctx.save();
	// Right on the axis, both halves are the same one.
	if (d > 1) {
		ctx.beginPath();
		for (const [along, out] of [[-far, 0], [far, 0], [far, far], [-far, far]]) ctx.lineTo(cx - ny * along + nx * out, cy + nx * along + ny * out);
		ctx.clip();
	}
	ctx.globalCompositeOperation = 'source-atop';
	ctx.drawImage(whole.canvas, 0, 0);
	ctx.restore();
}

function lay(ctx: Ctx, steps: Step[], layer: LiveLayer, depth = 0): void {
	for (const step of steps) {
		if ('picture' in step) {
			ctx.globalCompositeOperation = step.lay;
			ctx.drawImage(step.picture, 0, 0);
		} else if ('shapes' in step) paintShapeRun(ctx, step.shapes, layer.paint, step.depth);
		else if ('group' in step) {
			const g = clean(groups, depth + 1, ctx.canvas.width, ctx.canvas.height);
			lay(g, step.group, layer, depth + 1);
			ctx.drawImage(g.canvas, 0, 0);
		} else if (step.halves.length === (layer.state.isSymmetryEnabled ? 2 : 1)) layer.stroke(ctx, layer.state, kept?.layer);
		else paintHalf(ctx, step.halves[0], layer);
		// A painter may leave its blend or alpha behind.
		ctx.globalCompositeOperation = 'source-over';
		ctx.globalAlpha = 1;
	}
}

/** The layer with a shape for each half of the stroke that is seen somewhere. */
const withPen = (shapes: Shape[], touches: (Touch | null)[], z: number): Shape[] =>
	touches.reduce((all, t, i) => (t ? putUnder(all, { id: PEN + i, points: [], color: '', zIndex: z, isDrawInside: true }, t, colours) : all), shapes);

export const UNDER_LINE: UnderLine = {
	paint(ctx, layer) {
		const { shapes, state, z, points, project, paint } = layer, { width: w, height: h } = ctx.canvas;
		if (!points.length) return false;
		const touches = touchesOf(state, z, points);
		if (!touches.some(Boolean)) return false;
		clearTimeout(idle);
		idle = setTimeout(giveBack, IDLE);
		const at = project.point(0, 0), key = [JSON.stringify(touches), w, h, at.x, at.y, project.scale, project.opacity].join(), grads = [state.layerRenderModes, state.layerGradParams];
		if (kept?.from !== state.shapes || kept.key !== key || kept.grads.some((g, i) => g !== grads[i])) {
			used = 0;
			const layer = withPen(shapes, touches, z);
			kept = { from: state.shapes, key, grads, layer, steps: stepsOf(layer, 0, w, h, paint) };
		}
		whole = null;
		lay(ctx, kept.steps, layer);
		return true;
	},
	place(state, z, points) {
		const touches = touchesOf(state, z, points);
		return (shapes, added) => {
			for (const s of added) if (s.originalPoints) colours.add(s.id);
			const layer = added.reduce((all, s, i) => putUnder(all, s, touches[i] ?? {}, colours), shapes.filter(s => s.zIndex === z));
			let i = 0;
			return [...shapes.map(s => (s.zIndex === z ? layer[i++] : s)), ...layer.slice(i)];
		};
	},
};
