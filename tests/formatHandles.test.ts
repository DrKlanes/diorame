// Formato handles (v3.29.0): the resize geometry, the «custom» frame in files, and the undo contract of
// COMMIT_FORMAT_EDIT (one step per gesture, only the frame moves, the menu's SET_FORMAT stays outside the history).
import { describe, it, expect } from 'vitest';
import { base, run, stroke, straight, type Action } from './helpers/fixtures';
import { resizeFormat, resizeRect } from '../src/utils/formatResize';
import { aspectOf, fitFormat, sanitizeFormat, MIN_SIDE } from '../src/utils/formatFrame';
import { framePresets } from '../src/utils/formatExport';
import type { DrawFormat } from '../src/types/strataTypes';

const A: DrawFormat = { type: 'A', orientation: 'landscape', rect: { x: -200, y: -100, w: 400, h: 400 / Math.SQRT2 } };
const R = { x: 0, y: 0, w: 400, h: 200 };

describe('resizeRect', () => {
	it('a free corner drag moves only that corner; the opposite one stays', () => {
		expect(resizeRect(R, 'br', 40, 30, false, 2)).toEqual({ x: 0, y: 0, w: 440, h: 230 });
		expect(resizeRect(R, 'tl', 40, 30, false, 2)).toEqual({ x: 40, y: 30, w: 360, h: 170 });
	});
	it('a locked corner drag keeps the ratio and the opposite corner', () => {
		const r = resizeRect(R, 'tl', -100, 0, true, 2);
		expect(r.w / r.h).toBeCloseTo(2, 10);
		expect(r.x + r.w).toBeCloseTo(400, 10);
		expect(r.y + r.h).toBeCloseTo(200, 10);
		expect(r.w).toBeCloseTo(500, 10);
	});
	it('a locked corner dragged inward along one axis shrinks the frame (v3.29.1)', () => {
		const r = resizeRect(R, 'br', -100, 0, true, 2);
		expect(r).toEqual({ x: 0, y: 0, w: 300, h: 150 });
	});
	it('a locked side drag keeps the ratio, centred on the other axis', () => {
		const r = resizeRect(R, 'r', 100, 0, true, 2);
		expect(r).toEqual({ x: 0, y: -25, w: 500, h: 250 });
	});
	it('a free side drag changes one dimension only', () => {
		expect(resizeRect(R, 'b', 0, -50, false, 2)).toEqual({ x: 0, y: 0, w: 400, h: 150 });
	});
	it('never flips: past the opposite side it stops at the minimum size', () => {
		const r = resizeRect(R, 'l', 1000, 0, false, 2);
		expect(r.w).toBe(MIN_SIDE);
		expect(r.x + r.w).toBe(400);
		const l = resizeRect(R, 'br', -1000, -1000, true, 2);
		expect(l.w / l.h).toBeCloseTo(2, 10);
		expect(Math.min(l.w, l.h)).toBeCloseTo(MIN_SIDE, 10);
	});
	it('from the centre (Shift / Alt, v3.29.1): the centre stays, the size changes twice the drag', () => {
		expect(resizeRect(R, 'br', 40, 30, false, 2, true)).toEqual({ x: -40, y: -30, w: 480, h: 260 });
		expect(resizeRect(R, 'l', 50, 0, false, 2, true)).toEqual({ x: 50, y: 0, w: 300, h: 200 });
		const r = resizeRect(R, 'tr', 100, 0, true, 2, true);
		expect(r.w / r.h).toBeCloseTo(2, 10);
		expect(r.x + r.w / 2).toBeCloseTo(200, 10);
		expect(r.y + r.h / 2).toBeCloseTo(100, 10);
		expect(r.w).toBeCloseTo(600, 10);
	});
	it('move keeps the size', () => {
		expect(resizeRect(R, 'move', 7, -3, true, 2)).toEqual({ x: 7, y: -3, w: 400, h: 200 });
	});
});

describe('resizeFormat', () => {
	it('locked keeps the preset type; free makes it «custom» with its own orientation', () => {
		const locked = resizeFormat(A, 'br', 80, 0, true);
		expect(locked.type).toBe('A');
		expect(aspectOf(locked)).toBeCloseTo(Math.SQRT2, 10);
		const free = resizeFormat(A, 'b', 0, 500, false);
		expect(free.type).toBe('custom');
		expect(free.orientation).toBe('portrait');
	});
	it('a custom frame keeps its own ratio when locked, and «Ajustar a la vista» keeps it too', () => {
		const c: DrawFormat = { type: 'custom', orientation: 'landscape', rect: { x: 0, y: 0, w: 300, h: 100 } };
		expect(aspectOf(resizeFormat(c, 'tr', 60, 0, true))).toBeCloseTo(3, 10);
		const fit = fitFormat(c, { x: -500, y: -500, w: 1000, h: 1000 });
		expect(fit.type).toBe('custom');
		expect(aspectOf(fit)).toBeCloseTo(3, 10);
	});
});

describe('«custom» in files and exports', () => {
	it('sanitizeFormat keeps a custom frame with its height, and refuses one without it', () => {
		const c = { type: 'custom', orientation: 'portrait', rect: { x: 1, y: 2, w: 300, h: 100 } };
		expect(sanitizeFormat(c)).toEqual({ type: 'custom', orientation: 'landscape', rect: { x: 1, y: 2, w: 300, h: 100 } });
		expect(sanitizeFormat({ ...c, rect: { x: 1, y: 2, w: 300 } })).toBeNull();
		expect(sanitizeFormat({ ...c, rect: { x: 1, y: 2, w: 300, h: 4 } })).toBeNull();
	});
	it('a custom frame offers sizes by long side, with its own aspect', () => {
		const p = framePresets({ type: 'custom', orientation: 'landscape', rect: { x: 0, y: 0, w: 300, h: 100 } });
		expect(p.map(s => [s.width, s.height])).toEqual([[2048, 683], [3000, 1000], [4096, 1365]]);
	});
});

describe('COMMIT_FORMAT_EDIT and the history', () => {
	const after: DrawFormat = { type: 'custom', orientation: 'landscape', rect: { x: -300, y: -50, w: 600, h: 100 } };
	const s0 = run(base(), { type: 'SET_FORMAT', payload: A }, { type: 'ADD_SHAPE', payload: stroke('a', 'tapered', straight(0), 20) });
	const edit: Action[] = [{ type: 'SET_FORMAT', payload: after }, { type: 'COMMIT_FORMAT_EDIT', payload: { before: A, after } }];

	it('one gesture = one step; undo puts back the frame and nothing else, redo the new one', () => {
		const s1 = run(s0, ...edit);
		expect(s1.historyIndex).toBe(s0.historyIndex + 1);
		const u = run(s1, { type: 'UNDO' });
		expect(u.format).toEqual(A);
		expect(u.shapes).toBe(s1.shapes);
		expect(run(u, { type: 'REDO' }).format).toEqual(after);
	});
	it('a gesture that changed nothing pushes nothing', () => {
		expect(run(s0, { type: 'COMMIT_FORMAT_EDIT', payload: { before: A, after: A } }).historyIndex).toBe(s0.historyIndex);
	});
	it('undoing a stroke never moves the frame (the menu stays outside the history)', () => {
		const s1 = run(s0, { type: 'SET_FORMAT', payload: after });
		expect(run(s1, { type: 'UNDO' }).format).toEqual(after);
	});
});
