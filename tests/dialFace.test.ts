import { describe, expect, it } from 'vitest';
import { along, grainOn, shade, sow, stain } from '../src/components/strata/newui/dialFace';

// The grain of the dial of the gradient: dots that come and go with the light, each one in its place.
const SIDE = 64, grain = sow(SIDE, .68, .4);
const plain = (tone: number, much = 255) => { const data = new Uint8ClampedArray(SIDE * SIDE * 4); for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = tone; data[i + 3] = much; } return data; };
const ink = (is: object) => ({ angle: 0, intensity: .5, finish: 'gradient', radial: false, lightX: 0, lightY: 0, ...is }) as Parameters<typeof shade>[2];
const many = (on: Uint8Array) => on.reduce((n, v) => n + v, 0);

describe('the grain of the dial', () => {
	it('is thicker the darker it is, over the dots that were there', () => {
		expect(grainOn(1)).toBeGreaterThan(grainOn(.5));
		const [light, middle, dark] = [230, 150, 70].map(tone => stain(plain(tone), grain));
		expect(many(light)).toBeGreaterThan(0);
		expect(many(middle)).toBeGreaterThan(many(light) * 1.5);
		expect(many(dark)).toBeGreaterThan(many(middle) * 1.2);
		light.forEach((v, d) => { if (v) expect(middle[d] && dark[d]).toBe(1); });
	});

	it('is the same every time', () => {
		const [a, b] = [plain(120), plain(120)];
		stain(a, grain);
		stain(b, sow(SIDE, .68, .4));
		expect(a).toEqual(b);
	});

	it('only stains: nothing gets lighter, and where a fade has gone there is hardly any', () => {
		const data = plain(150);
		stain(data, grain);
		for (let i = 0; i < data.length; i += 4) expect(data[i]).toBeLessThanOrEqual(150);
		expect(many(stain(plain(90, 0), grain))).toBeLessThan(many(stain(plain(90), grain)) / 4);
	});
});

describe('the light of the dial', () => {
	const shaded = (is: object) => { const data = new Uint8ClampedArray(SIDE * SIDE * 4); shade(data, SIDE, ink(is)); return (x: number, y: number) => [...data.slice((y * SIDE + x) * 4, (y * SIDE + x) * 4 + 4)]; };

	it('goes from the light to the dark where the angle says, farther apart with more intensity', () => {
		const right = shaded({}), down = shaded({ angle: 90 }), little = shaded({ intensity: 0 });
		expect(right(1, 32)[0]).toBeGreaterThan(right(32, 32)[0]);
		expect(right(32, 32)[0]).toBeGreaterThan(right(62, 32)[0]);
		expect(down(32, 1)).toEqual(right(1, 32));
		expect(little(1, 32)[0] - little(62, 32)[0]).toBeGreaterThan(40);
		expect(right(1, 32)[0] - right(62, 32)[0]).toBeGreaterThan(little(1, 32)[0] - little(62, 32)[0]);
		// The grey of the ink, whatever the colour.
		const [r, g, b] = right(32, 32);
		expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(9);
	});

	it('from a point, it is lightest there and dark all around the rim', () => {
		const from = along(ink({ radial: true, lightX: .4, lightY: -.3 }));
		expect(from(.4, -.3)).toBeCloseTo(0);
		for (let a = 0; a < 6.28; a += .5) expect(from(Math.cos(a), Math.sin(a))).toBeCloseTo(1);
		expect(from(0, 0)).toBeGreaterThan(0);
		expect(from(0, 0)).toBeLessThan(1);
	});

	it('of a fade, what goes is the ink and not its tone', () => {
		const at = shaded({ finish: 'fade' }), [a, b] = [at(1, 32), at(62, 32)];
		expect(a.slice(0, 3)).toEqual(b.slice(0, 3));
		expect(a[3]).toBeGreaterThan(240);
		expect(b[3]).toBeLessThan(40);
	});
});
