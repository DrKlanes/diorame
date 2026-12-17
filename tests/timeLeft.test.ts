// How long a transfer still takes (v3.31.50, utils/timeLeft.ts): what the bar of «Enviar al móvil» says on both sides.
import { describe, expect, it } from 'vitest';
import { createTimeLeft, roundedTimeLeft } from '../src/utils/timeLeft';

/** Progress at a steady speed, a reading every `stepMs`. */
function feed(left: ReturnType<typeof createTimeLeft>, from: number, perSecond: number, t0: number, seconds: number, stepMs = 250) {
	for (let t = 0; t <= seconds * 1000; t += stepMs) left.push(from + perSecond * t / 1000, t0 + t);
}

describe('time left', () => {
	it('at a steady speed it is what is left over the speed', () => {
		const left = createTimeLeft();
		feed(left, 0, 0.01, 1000, 20);
		expect(left.seconds(21000)).toBeCloseTo(80, 5);
	});
	it('says nothing until there is something to measure', () => {
		const left = createTimeLeft();
		expect(left.seconds(0)).toBeNull();
		left.push(0, 0);
		expect(left.seconds(60000)).toBeNull();
		left.push(0.1, 500);
		expect(left.seconds(1500)).toBeNull();
		expect(left.seconds(2000)).not.toBeNull();
	});
	it('follows the speed of now, not the average of the whole transfer', () => {
		const left = createTimeLeft();
		feed(left, 0, 0.02, 0, 20);
		feed(left, 0.4, 0.002, 20000, 20);
		expect(left.seconds(40000)!).toBeCloseTo((1 - 0.44) / 0.002, 0);
	});
	it('with nothing arriving it grows, it does not stay at the last figure', () => {
		const left = createTimeLeft();
		feed(left, 0, 0.05, 0, 10);
		const before = left.seconds(10000)!;
		expect(left.seconds(20000)!).toBeGreaterThan(before * 1.5);
		expect(left.seconds(60000)!).toBeGreaterThan(before * 4);
	});
	it('a progress that goes back is another transfer: it starts measuring again', () => {
		const left = createTimeLeft();
		feed(left, 0, 0.05, 0, 15);
		left.push(0, 16000);
		expect(left.seconds(30000)).toBeNull();
		feed(left, 0, 0.01, 30000, 10);
		expect(left.seconds(40000)!).toBeGreaterThan(50);
	});
	it('few and far apart readings (64 KB pieces on a slow line) still give a figure', () => {
		const left = createTimeLeft();
		left.push(0.1, 0);
		left.push(0.2, 20000);
		left.push(0.3, 40000);
		expect(left.seconds(40000)).toBeCloseTo(140, 5);
	});
	it('is said rounded up, by fives up to a minute and a half, then in minutes', () => {
		expect([0, 3, 5, 5.1, 42, 60, 90, 91, 120, 121, 600].map(s => Object.values(roundedTimeLeft(s)).join(' '))).toEqual(
			['seconds 5', 'seconds 5', 'seconds 5', 'seconds 10', 'seconds 45', 'seconds 60', 'seconds 90', 'minutes 2', 'minutes 2', 'minutes 3', 'minutes 10']);
	});
});
