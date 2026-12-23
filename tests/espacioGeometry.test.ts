import { describe, it, expect } from 'vitest';
import {
	BADGE, DRAG_STEP, RAIL_STEP, SHEET_ASPECT, SNAP_RADIUS, STAGE,
	badgeSpots, railPoint, sheetCorner, sheetRegion, sheetSize, snapPosition, travelToPositions,
} from '../src/utils/espacioGeometry';

// The window of «Espacio»: what a drag means and where things are drawn. The rules of the positions themselves
// (neighbours, gap, range) are in layerDepth.test.ts.

const railLength = Math.hypot(RAIL_STEP.x, RAIL_STEP.y);
const room = BADGE / railLength;

describe('a drag along the rail', () => {
	it('one step of the rail is one position, at any zoom of the stage', () => {
		expect(travelToPositions(RAIL_STEP.x, RAIL_STEP.y)).toBeCloseTo(1, 10);
		expect(travelToPositions(RAIL_STEP.x * 3, RAIL_STEP.y * 3)).toBeCloseTo(3, 10);
		expect(travelToPositions(RAIL_STEP.x * 0.6, RAIL_STEP.y * 0.6, 0.6)).toBeCloseTo(1, 10);
	});

	it('moving across the rail moves nothing; straight down or right moves forward', () => {
		expect(travelToPositions(RAIL_STEP.y, -RAIL_STEP.x)).toBeCloseTo(0, 10);
		expect(travelToPositions(0, 20)).toBeGreaterThan(0);
		expect(travelToPositions(20, 0)).toBeGreaterThan(0);
		expect(travelToPositions(0, -20)).toBeLessThan(0);
	});
});

describe('the magnet', () => {
	it('close to a mark, the layer goes to the mark', () => {
		expect(snapPosition(3 + SNAP_RADIUS - 0.01)).toBe(3);
		expect(snapPosition(3 - SNAP_RADIUS + 0.01)).toBe(3);
		expect(snapPosition(3 + SNAP_RADIUS + 0.02)).not.toBe(3);
		expect(snapPosition(4.92)).toBe(5);
	});

	it('away from the marks it moves on the fine grid, so it can be let go between two', () => {
		expect(snapPosition(3.31)).toBe(3.3);
		expect(snapPosition(3.5)).toBe(3.5);
		expect(snapPosition(3.33)).toBe(3.35);
		expect(DRAG_STEP).toBeLessThan(SNAP_RADIUS);
	});

	it('never leaves the rail', () => {
		expect(snapPosition(-4)).toBe(0);
		expect(snapPosition(12)).toBe(9);
		expect(snapPosition(Number.NEGATIVE_INFINITY)).toBe(0);
	});
});

describe('the numbers on the rail', () => {
	const apart = (spots: number[]) => spots.slice(1).map((s, i) => s - spots[i]);

	it('alone, each number stands on its own layer', () => {
		expect(badgeSpots([0, 1, 2, 3])).toEqual([0, 1, 2, 3]);
		expect(badgeSpots([0, 4.5, 9])).toEqual([0, 4.5, 9]);
		expect(badgeSpots([])).toEqual([]);
	});

	it('layers that stand together: their numbers move apart just enough, around where the layers are', () => {
		const spots = badgeSpots([4, 4.1]);
		expect(apart(spots)[0]).toBeGreaterThanOrEqual(room);
		expect((spots[0] + spots[1]) / 2).toBeCloseTo(4.05, 10);
		// The ones that had room stay put.
		expect(badgeSpots([0, 4, 4.1, 9])[0]).toBe(0);
		expect(badgeSpots([0, 4, 4.1, 9])[3]).toBe(9);
	});

	it('however the layers are packed, no number covers another, in order and inside the stage', () => {
		const packs = [
			[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
			[8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 9],
			[0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
			[0, 3, 3.1, 3.2, 3.3, 9],
			[2, 2.1, 6.4, 6.5, 6.6],
		];
		for (const positions of packs) {
			const spots = badgeSpots(positions);
			expect(spots).toHaveLength(positions.length);
			for (const gap of apart(spots)) expect(gap).toBeGreaterThanOrEqual(room - 1e-9);
			for (const s of spots) {
				const p = railPoint(s);
				expect(p.x - BADGE / 2).toBeGreaterThanOrEqual(0);
				expect(p.y + BADGE / 2).toBeLessThanOrEqual(STAGE.h);
			}
		}
	});
});

describe('the sheets', () => {
	it('every sheet fits the stage at both ends of the rail, whatever the drawing\'s proportions', () => {
		const skew = Math.tan(13 * Math.PI / 180);
		for (const aspect of [0.2, SHEET_ASPECT.min, 1, 4 / 3, 16 / 9, SHEET_ASPECT.max, 5]) {
			const size = sheetSize(aspect);
			const back = sheetCorner(0), front = sheetCorner(9);
			expect(back.y - size.h - size.w * skew).toBeGreaterThanOrEqual(0);
			expect(front.x + size.w).toBeLessThanOrEqual(STAGE.w);
			expect(front.y).toBeLessThanOrEqual(STAGE.h);
			expect(size.w / size.h).toBeGreaterThan(SHEET_ASPECT.min - 0.02);
			expect(size.w / size.h).toBeLessThan(SHEET_ASPECT.max + 0.05);
		}
	});

	it('a very wide or very tall drawing gets air around it, never cut', () => {
		const wide = sheetRegion({ x: 0, y: 0, w: 1000, h: 100 });
		expect(wide.w / wide.h).toBeCloseTo(SHEET_ASPECT.max, 10);
		expect(wide).toMatchObject({ x: 0, w: 1000 });
		expect(wide.y + wide.h / 2).toBeCloseTo(50, 10);
		const tall = sheetRegion({ x: 0, y: 0, w: 100, h: 1000 });
		expect(tall.w / tall.h).toBeCloseTo(SHEET_ASPECT.min, 10);
		expect(tall.x + tall.w / 2).toBeCloseTo(50, 10);
		const fine = { x: 3, y: 4, w: 400, h: 300 };
		expect(sheetRegion(fine)).toBe(fine);
	});
});
