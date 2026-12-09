import { describe, expect, it } from 'vitest';
import { formatGate, formatGateApplies, formatGateOf } from '../src/utils/formatGate';
import type { DrawFormat } from '../src/types/strataTypes';

const f45: DrawFormat = { type: '4:5', orientation: 'portrait', rect: { x: -400, y: -500, w: 800, h: 1000 } };

describe('Formato in CINEMA 3D presets: the canvas gate (v3.29.10)', () => {
	it('fits the proportion centred, as large as the stage allows', () => {
		expect(formatGate(1366, 1024, 4 / 5)).toEqual({ x: 273, y: 0, w: 819, h: 1024 });
		expect(formatGate(1000, 1000, 16 / 9)).toEqual({ x: 0, y: 218, w: 1000, h: 563 });
		expect(formatGate(800, 600, 4 / 3)).toEqual({ x: 0, y: 0, w: 800, h: 600 });
	});

	it('never exceeds the stage and degrades safely', () => {
		const g = formatGate(1180, 820, Math.SQRT2);
		expect(g.w).toBeLessThanOrEqual(1180);
		expect(g.h).toBeLessThanOrEqual(820);
		expect(formatGate(0, 0, 1)).toEqual({ x: 0, y: 0, w: 0, h: 0 });
	});

	it('applies only in CINEMA, with a frame, outside the flat view', () => {
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'forward', format: f45 })).toBe(true);
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'flat', format: f45 })).toBe(false);
		expect(formatGateApplies({ mode: 'drawing', cinematicType: 'forward', format: f45 })).toBe(false);
		expect(formatGateApplies({ mode: 'cinematic', cinematicType: 'orbit', format: null })).toBe(false);
		expect(formatGateOf({ mode: 'cinematic', cinematicType: 'orbit', format: null }, { w: 1000, h: 800 })).toBeNull();
	});
});
