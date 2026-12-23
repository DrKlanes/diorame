// «Espacio», the window: where things fall on its stage and what a drag means. Pure numbers, no DOM.
// The view has one fixed angle: the depth axis is a rail that runs down and to the right, from the back (position 0,
// top left) to the front (position 9, bottom right), and each layer is a sheet standing on it.
import { MAX_LAYER_POSITION } from './layerDepth';

/** The stage, in CSS px at scale 1. */
export const STAGE = { w: 272, h: 326 } as const;
/** Where position 0 stands on the rail, and how far one position is from the next. */
const RAIL_START = { x: 34, y: 130 } as const;
export const RAIL_STEP = { x: 12, y: 20 } as const;
const STEP_LENGTH_2 = RAIL_STEP.x * RAIL_STEP.x + RAIL_STEP.y * RAIL_STEP.y;

/** A sheet: its bottom left corner stands this far from its point of the rail. */
export const SHEET_OFFSET = { x: 16, y: -4 } as const;
/** The slant of a sheet's top and bottom edges (CSS skewY). */
export const SHEET_SKEW_DEG = -13;
const SHEET_MAX = { w: 108, h: 96 } as const;
/** The proportions a sheet may have (width / height): a drawing wider or taller than this is shown with air around. */
export const SHEET_ASPECT = { min: 0.7, max: 2 } as const;

/** The magnet: a layer dragged this close to a mark of the rail goes to the mark. */
export const SNAP_RADIUS = 0.14;
/** Away from the marks a drag moves in steps of this size. */
export const DRAG_STEP = 0.05;
/** One press of an arrow key. */
export const KEY_STEP = 0.1;

export const BADGE = 20;

export const railPoint = (position: number): { x: number; y: number } => ({
	x: RAIL_START.x + position * RAIL_STEP.x,
	y: RAIL_START.y + position * RAIL_STEP.y,
});

/** The size of every sheet for a drawing of this proportion: as large as fits its box. */
export function sheetSize(aspect: number): { w: number; h: number } {
	const a = Math.min(SHEET_ASPECT.max, Math.max(SHEET_ASPECT.min, aspect));
	return a >= SHEET_MAX.w / SHEET_MAX.h ? { w: SHEET_MAX.w, h: Math.round(SHEET_MAX.w / a) } : { w: Math.round(SHEET_MAX.h * a), h: SHEET_MAX.h };
}

/** How many positions a pointer travel is: its part along the rail. `scale`: the stage's zoom on screen. */
export const travelToPositions = (dx: number, dy: number, scale = 1): number =>
	(dx * RAIL_STEP.x + dy * RAIL_STEP.y) / (STEP_LENGTH_2 * scale);

/** Where a drag leaves a layer: on the mark when it is close to one (the magnet), on the fine grid otherwise. */
export function snapPosition(target: number): number {
	const t = Math.min(MAX_LAYER_POSITION, Math.max(0, target));
	const mark = Math.round(t);
	if (Math.abs(t - mark) <= SNAP_RADIUS) return mark;
	const steps = Math.round(1 / DRAG_STEP);
	return Math.round(t * steps) / steps;
}

const STEP_LENGTH = Math.sqrt(STEP_LENGTH_2);
/** The room a number takes on the rail, in positions. */
const BADGE_ROOM = (BADGE + 1) / STEP_LENGTH;
/** How far past the rail's two ends a number may stand. */
const RAIL_OVERHANG = 0.3;

/**
 * Where each layer's number is drawn on the rail. Alone, on its layer's own position. The numbers of layers that
 * stand close together would cover each other, so they move apart along the rail just enough to stand side by side
 * (the least total move, in the same order, inside the rail): every number stays in sight and can be taken, however
 * the layers are packed. Their sheets stay where the layers really are.
 */
export function badgeSpots(positions: readonly number[]): number[] {
	const n = positions.length;
	// With y = position − i × room the rule «a room apart» becomes «never decreasing»: pool the neighbours that break it.
	const blocks: { sum: number; count: number }[] = [];
	positions.forEach((p, i) => {
		blocks.push({ sum: p - i * BADGE_ROOM, count: 1 });
		while (blocks.length > 1 && blocks[blocks.length - 2].sum / blocks[blocks.length - 2].count > blocks[blocks.length - 1].sum / blocks[blocks.length - 1].count) {
			const last = blocks.pop()!;
			blocks[blocks.length - 1].sum += last.sum;
			blocks[blocks.length - 1].count += last.count;
		}
	});
	const lo = -RAIL_OVERHANG, hi = MAX_LAYER_POSITION + RAIL_OVERHANG - (n - 1) * BADGE_ROOM;
	const spots: number[] = [];
	for (const b of blocks) {
		const y = Math.min(Math.max(b.sum / b.count, lo), Math.max(lo, hi));
		for (let k = 0; k < b.count; k++) spots.push(y + spots.length * BADGE_ROOM);
	}
	return spots;
}

/** The bottom left corner of a layer's sheet: where the line from its number ends. */
export const sheetCorner = (position: number): { x: number; y: number } => {
	const p = railPoint(position);
	return { x: p.x + SHEET_OFFSET.x, y: p.y + SHEET_OFFSET.y };
};

/** A rectangle of the drawing brought to a proportion a sheet can have, with air on the short side. */
export function sheetRegion(box: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
	const a = box.w / box.h;
	if (a > SHEET_ASPECT.max) {
		const h = box.w / SHEET_ASPECT.max;
		return { x: box.x, y: box.y - (h - box.h) / 2, w: box.w, h };
	}
	if (a < SHEET_ASPECT.min) {
		const w = box.h * SHEET_ASPECT.min;
		return { x: box.x - (w - box.w) / 2, y: box.y, w, h: box.h };
	}
	return box;
}
