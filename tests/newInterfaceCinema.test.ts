// The corner of the cameras: the geometry a hand notices, and the drag of the speed. What it does, in e2e/newInterfaceCinema.spec.ts.
import { describe, expect, it } from 'vitest';
import { CAMERAS } from '../src/components/strata/newui/cinema/cameras';
import { cameraSpot, lensSpot, partAt, stationSpot } from '../src/components/strata/newui/cinema/cameraFan';
import { dragSpeed } from '../src/components/strata/newui/cinema/dragSpeed';
import { BOX, CORE, FOLDED, OPEN } from '../src/components/strata/newui/fan';

const DISC = 17, between = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the corner of the cameras', () => {
	it.each([[0, FOLDED, CORE[0]], [1, OPEN, CORE[1]]])('at %i, every disc is inside the piece, off the core and off the others', (e, size, core) => {
		const spots = CAMERAS.map((_, i) => cameraSpot(i, e));
		spots.forEach((s, i) => {
			const r = DISC * s.scale, d = Math.hypot(BOX - s.x, BOX - s.y);
			expect(d + r, CAMERAS[i].type).toBeLessThan(size);
			expect(d - r, CAMERAS[i].type).toBeGreaterThan(core);
			expect(Math.min(BOX - s.x, BOX - s.y) - r, CAMERAS[i].type).toBeGreaterThan(3);
			spots.slice(i + 1).forEach((o, k) => expect(between(s, o), `${CAMERAS[i].type} ${CAMERAS[i + 1 + k].type}`).toBeGreaterThan(2 * r));
		});
	});

	it.each([0, 1])('at %i, a press in the middle of each one is that one', e => {
		CAMERAS.forEach((_, i) => { const s = cameraSpot(i, e); expect(partAt(s.x, s.y, e)).toEqual({ kind: 'camera', at: i }); });
		const lens = lensSpot(e);
		expect(partAt(lens.x, lens.y, e)).toEqual({ kind: 'lens' });
	});

	it('open, the stations are pressed; folded, they are not there', () => {
		for (let i = 0; i < 3; i++) {
			const s = stationSpot(i, 1), folded = stationSpot(i, 0);
			expect(partAt(s.x, s.y, 1)).toEqual({ kind: 'station', at: i });
			expect(partAt(folded.x, folded.y, 0)?.kind).toBe('lens');
		}
	});
});

describe('the drag of the speed', () => {
	it('moves at once both ways, reaches the ends, and stops on 1 when it goes by', () => {
		expect(dragSpeed(1, 0)).toBe(1);
		expect(dragSpeed(1, 4)).toBeGreaterThan(1);
		expect(dragSpeed(1, -4)).toBeLessThan(1);
		expect(dragSpeed(1, 400)).toBe(3);
		expect(dragSpeed(3, -400)).toBe(.1);
		const down = Array.from({ length: 200 }, (_, d) => dragSpeed(3, -d));
		expect(down.filter(v => v === 1).length).toBeGreaterThan(20);
		expect([...down].sort((a, b) => b - a)).toEqual(down);
	});
});
