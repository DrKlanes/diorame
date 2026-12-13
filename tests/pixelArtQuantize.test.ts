import { describe, it, expect } from 'vitest';
import { quantizePixelArt } from '../src/components/strata/canvas/PixelArtProcessor';
import { BAYER_MATRIX_4X4, PALETTE_CGA, PALETTE_RGB8, PALETTE_RETRO, PALETTE_HANDHELD, PALETTE_STYLIZED } from '../src/components/strata/pixelArtPalettes';

// The pixel-art loop as it was up to v3.30.11 (two passes, palette searched for every pixel), kept here word for word as
// the reference: quantizePixelArt (v3.31.0: one pass, transparent pixels skipped, palette answers remembered) must put
// the same picture on the canvas. A canvas stores premultiplied alpha, so a pixel whose alpha ends at 0 has no colour:
// the comparison is the alpha of every pixel and the colour of every pixel that is left visible.
function referenceQuantize(d: Uint8ClampedArray, sw: number, sh: number, pixelArtDepth: number, pixelArtDither: number, palette: string[]): void {
	const bayerMatrix4x4 = BAYER_MATRIX_4X4;
	const depthVal = pixelArtDepth || 4;
	let mode = 'quantize';
	let activePalette: readonly number[][] | null = null;
	let quantLevels = 4;

	if (depthVal <= 2) {
		mode = '1bit';
	} else if (depthVal <= 4) {
		mode = 'palette';
		activePalette = PALETTE_CGA;
	} else if (depthVal <= 6) {
		mode = 'palette';
		activePalette = PALETTE_RGB8;
	} else if (depthVal <= 8) {
		mode = 'palette';
		activePalette = PALETTE_RETRO;
	} else if (depthVal === 10) {
		mode = 'quantize';
		quantLevels = 5;
	} else if (depthVal === 12) {
		mode = 'palette';
		activePalette = PALETTE_HANDHELD;
	} else if (depthVal === 14) {
		mode = 'palette';
		activePalette = PALETTE_STYLIZED;
	} else if (depthVal >= 16) {
		mode = 'original';
	}

	const getClosest = (r: number, g: number, b: number, pal: readonly number[][]) => {
		let minD = Infinity, best = pal[0];
		for (let i = 0; i < pal.length; i++) {
			const c = pal[i];
			const dist = (r - c[0]) * (r - c[0]) + (g - c[1]) * (g - c[1]) + (b - c[2]) * (b - c[2]);
			if (dist < minD) { minD = dist; best = c; }
		}
		return best;
	};

	const qStep = 255 / (quantLevels - 1);
	const ditherAmount = pixelArtDither ?? 0;

	const userPaletteRGB = (mode === 'original' && ditherAmount > 0 && palette)
		? palette.map((hex: string) => {
			const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
			return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [0, 0, 0];
		})
		: null;

	for (let y = 0; y < sh; y++) {
		const row = ditherAmount > 0 ? bayerMatrix4x4[y % 4] : null;
		for (let x = 0; x < sw; x++) {
			const i = (y * sw + x) * 4;
			let r = d[i], g = d[i + 1], b = d[i + 2];

			if (row) {
				const baseScale = mode === '1bit' ? 64 : ((mode === 'palette' || mode === 'original') ? 32 : qStep);
				const dScale = (baseScale * 0.4) * ditherAmount;

				const noise = (row[x % 4] - 31.5) / 32 * dScale;
				r = Math.max(0, Math.min(255, r + noise));
				g = Math.max(0, Math.min(255, g + noise));
				b = Math.max(0, Math.min(255, b + noise));
			}

			if (mode === 'original') {
				if (ditherAmount > 0 && userPaletteRGB && userPaletteRGB.length > 0) {
					const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];

					const best = getClosest(r0, g0, b0, userPaletteRGB);
					const distSq = (r0 - best[0]) * (r0 - best[0]) + (g0 - best[1]) * (g0 - best[1]) + (b0 - best[2]) * (b0 - best[2]);

					const t = Math.max(0, Math.min(1, (distSq - 20) / 780));
					let factor = t * t * (3 - 2 * t);
					factor = Math.pow(factor, 0.65);

					if (factor > 0.01 && row) {
						const baseScale = 32;
						const dScale = (baseScale * 0.4) * ditherAmount * factor;
						const noise = (row[x % 4] - 31.5) / 32 * dScale;

						const rN = Math.max(0, Math.min(255, r0 + noise));
						const gN = Math.max(0, Math.min(255, g0 + noise));
						const bN = Math.max(0, Math.min(255, b0 + noise));

						const bestN = getClosest(rN, gN, bN, userPaletteRGB);
						d[i] = bestN[0]; d[i + 1] = bestN[1]; d[i + 2] = bestN[2];
					} else {
						d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2];
					}
				} else if (ditherAmount > 0) {
					d[i] = r; d[i + 1] = g; d[i + 2] = b;
				}
			} else if (mode === '1bit') {
				const lum = 0.299 * r + 0.587 * g + 0.114 * b;
				const val = lum > 128 ? 255 : 0;
				d[i] = val; d[i + 1] = val; d[i + 2] = val;
			} else if (mode === 'palette' && activePalette) {
				const c = getClosest(r, g, b, activePalette);
				d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
			} else if (mode === 'quantize') {
				d[i] = Math.floor(r / qStep + 0.5) * qStep;
				d[i + 1] = Math.floor(g / qStep + 0.5) * qStep;
				d[i + 2] = Math.floor(b / qStep + 0.5) * qStep;
			}
		}
	}

	for (let j = 3; j < d.length; j += 4) {
		if (d[j] > 0 && d[j] < 255) {
			const pi = (j - 3) / 4;
			const px = pi % sw, py = Math.floor(pi / sw);
			const bayerVal = bayerMatrix4x4[py % 4][px % 4] / 64;
			d[j] = (d[j] / 255) > bayerVal ? 255 : 0;
		}
	}
}

// A picture with everything the loop can meet: flat areas (the memo's best case), gradients, noise, and every kind of
// alpha (0, 255, and the smooth values the fade gradient leaves). Width not a multiple of 4, to move the Bayer phase.
function picture(sw: number, sh: number, seed: number): Uint8ClampedArray {
	let s = seed >>> 0;
	const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
	const d = new Uint8ClampedArray(sw * sh * 4);
	for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
		const i = (y * sw + x) * 4;
		const zone = Math.floor(x / (sw / 4));
		if (zone === 0) { d[i] = 200; d[i + 1] = 40; d[i + 2] = 60; }
		else if (zone === 1) { d[i] = Math.round(255 * x / sw); d[i + 1] = Math.round(255 * y / sh); d[i + 2] = 128; }
		else { d[i] = Math.floor(rnd() * 256); d[i + 1] = Math.floor(rnd() * 256); d[i + 2] = Math.floor(rnd() * 256); }
		const band = Math.floor(y / (sh / 4));
		d[i + 3] = band === 0 ? 255 : band === 1 ? 0 : band === 2 ? Math.round(255 * x / sw) : Math.floor(rnd() * 256);
	}
	return d;
}

function mismatches(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
	let n = 0;
	for (let i = 0; i < a.length; i += 4) {
		if (a[i + 3] !== b[i + 3]) { n++; continue; }
		if (a[i + 3] !== 0 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])) n++;
	}
	return n;
}

const USER_PALETTE = ['#1a1a1a', '#e63946', '#f1faee', '#a8dadc', '#457b9d', 'not-a-colour'];
const DEPTHS = [0, 2, 4, 6, 8, 10, 12, 14, 16];
const DITHERS = [0, 0.25, 0.6, 1];

describe('quantizePixelArt paints what the loop it replaces painted', () => {
	for (const depth of DEPTHS) for (const dither of DITHERS) {
		it(`depth ${depth}, dither ${dither}`, () => {
			const sw = 61, sh = 44;
			const ref = picture(sw, sh, 7);
			const got = ref.slice();
			referenceQuantize(ref, sw, sh, depth, dither, USER_PALETTE);
			quantizePixelArt(got, sw, sh, depth, dither, USER_PALETTE);
			expect(mismatches(got, ref)).toBe(0);
		});
	}

	// The remembered answers belong to one palette and one dither: going back and forth between settings, and between
	// pictures, must never serve an answer of the other.
	it('settings and pictures interleaved', () => {
		const sw = 53, sh = 40;
		const steps: [number, number, number][] = [[8, 0.6, 1], [8, 0.6, 2], [6, 0.6, 1], [8, 0.3, 1], [8, 0, 2], [14, 1, 3], [8, 0.6, 3], [4, 0.6, 1], [8, 0.6, 1]];
		for (const [depth, dither, seed] of steps) {
			const ref = picture(sw, sh, seed);
			const got = ref.slice();
			referenceQuantize(ref, sw, sh, depth, dither, USER_PALETTE);
			quantizePixelArt(got, sw, sh, depth, dither, USER_PALETTE);
			expect(mismatches(got, ref)).toBe(0);
		}
	});

	// The check has to be able to fail: the old loop against itself with another dither is not the same picture.
	it('the comparison sees a difference', () => {
		const sw = 61, sh = 44;
		const a = picture(sw, sh, 7), b = a.slice();
		referenceQuantize(a, sw, sh, 8, 0.6, USER_PALETTE);
		referenceQuantize(b, sw, sh, 8, 0.2, USER_PALETTE);
		expect(mismatches(a, b)).toBeGreaterThan(0);
	});
});
