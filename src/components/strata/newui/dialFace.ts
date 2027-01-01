// What the dial is painted with. It says where the light goes and how strong it is, that are the layer's, and no colour, that is only
// of what is painted next: the gradient goes in the grey of the ink, with a very fine grain over it so that it is not taken for a grey
// that was chosen. Each dot has one place and one darkness from which it is there: turning the light, they come and go, and none moves.
import { dice } from './grain';
import { at, RIM } from './hand';
import type { Ink } from './ink';
import { mix } from './springs';

/** Px of the paint for each one of the dial. */
export const SHARP = 2;
export const SIDE = 2 * RIM * SHARP;
/** Knobs. How light it is at each end, from the ink (0) to the paper (1), with no intensity and with all of it; where a fade starts from,
 *  and how much of it is left at its end with none. Farther apart than an ink goes: this has to say which way at a glance. */
const LIGHT = [.82, 1], DARK = [.5, .14], FADE = .29, LEFT = .34;
/** And the grain: how big a dot is (px), how many there are a px where it is lightest and where it is darkest, how much each stains. */
export const DOT = .34;
const SPARSE = .08, DENSE = 1.6, STAIN = .34;
const INK = [27, 27, 26], PAPER = [245, 243, 238];
/** Ink that much diluted in the paper. */
const dilute = (light: number) => INK.map((v, i) => mix(v, PAPER[i], light));
export const greyOf = (light: number, much = 1) => `rgb(${dilute(light).map(Math.round).join(' ')} / ${much.toFixed(3)})`;

/** How many dots there are in a px, by how dark it is (0 to 1). */
export const grainOn = (dark: number) => mix(SPARSE, DENSE, dark ** 1.25);

type Grain = { /** The density from which each dot is there. */ needs: Float32Array; middle: Uint32Array; /** Where the px of each one begin. */ from: Uint32Array; where: Uint32Array; much: Float32Array };
/** The dots of a round picture of this side, in px of the picture. None on top of another, that would be a stain. */
export function sow(side: number, r: number, most: number): Grain {
	const roll = dice(7), needs: number[] = [], middle: number[] = [], from: number[] = [], where: number[] = [], much: number[] = [];
	const cell = 1.8 * r, near = new Map<number, [number, number][]>();
	for (let n = Math.round(side * side * most); n > 0; n--) {
		const x = roll() * side, y = roll() * side, need = roll(), i = Math.floor(x / cell), j = Math.floor(y / cell);
		if (Math.hypot(x - side / 2, y - side / 2) > side / 2 - r) continue;
		let isFree = true;
		for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const [p, q] of near.get(a * 4096 + b) ?? []) if (Math.hypot(p - x, q - y) < cell) isFree = false;
		if (!isFree) continue;
		near.set(i * 4096 + j, [...near.get(i * 4096 + j) ?? [], [x, y]]);
		needs.push(need);
		middle.push(Math.floor(y) * side + Math.floor(x));
		from.push(where.length);
		for (let v = Math.floor(y - r - .5); v <= y + r + .5; v++) for (let u = Math.floor(x - r - .5); u <= x + r + .5; u++) {
			const cover = Math.min(1, Math.max(0, r + .5 - Math.hypot(u + .5 - x, v + .5 - y)));
			if (cover && u >= 0 && v >= 0 && u < side && v < side) { where.push(v * side + u); much.push(cover * STAIN); }
		}
	}
	from.push(where.length);
	return { needs: Float32Array.from(needs, n => n * DENSE), middle: Uint32Array.from(middle), from: Uint32Array.from(from), where: Uint32Array.from(where), much: Float32Array.from(much) };
}

/** Stains a picture that is there already: as many dots in each place as it is dark. Returns which ones. */
export function stain(data: Uint8ClampedArray, { needs, middle, from, where, much }: Grain): Uint8Array {
	const on = new Uint8Array(needs.length);
	for (let d = 0; d < on.length; d++) { const i = middle[d] * 4; on[d] = grainOn((1 - data[i] / 255) * data[i + 3] / 255) > needs[d] ? 1 : 0; }
	for (let d = 0; d < on.length; d++) if (on[d]) for (let k = from[d]; k < from[d + 1]; k++) {
		const i = where[k] * 4, m = much[k], a = data[i + 3] / 255, all = m + a * (1 - m);
		for (let c = 0; c < 3; c++) data[i + c] = (INK[c] * m + data[i + c] * a * (1 - m)) / all;
		data[i + 3] = all * 255;
	}
	return on;
}

/** How far along the light each place is, from 0 to 1: along a line, or from a point to the rim. `x`, `y`: from the centre, in rims. */
export function along({ angle, radial, lightX, lightY }: Ink): (x: number, y: number) => number {
	if (!radial) { const { x: u, y: v } = at(angle, .5); return (x, y) => .5 + x * u + y * v; }
	// Of the circles that grow from that point to the rim, the one that goes through here: as the browser's own (canvas/light.ts).
	const room = 1 - lightX * lightX - lightY * lightY;
	return (x, y) => { const p = x - lightX, q = y - lightY, b = p * lightX + q * lightY; return (b + Math.sqrt(b * b + room * (p * p + q * q))) / room; };
}

/** The light of a layer, from one side of the dial to the other, before its grain. */
export function shade(data: Uint8ClampedArray, side: number, ink: Ink): void {
	const k = ink.intensity ** .5, isFade = ink.finish === 'fade', from = along(ink);
	const [p, q] = (isFade ? [FADE, FADE] : [mix(LIGHT[0], LIGHT[1], k), mix(DARK[0], DARK[1], k)]).map(dilute), left = isFade ? LEFT * (1 - k) : 1;
	// The tones first: then each px is one number.
	const tones = new Uint8ClampedArray(4 * 512), tone = new Uint32Array(tones.buffer), px = new Uint32Array(data.buffer, data.byteOffset, side * side);
	for (let i = 0; i < 512; i++) { const t = i / 511; for (let c = 0; c < 3; c++) tones[4 * i + c] = mix(p[c], q[c], t); tones[4 * i + 3] = 255 * mix(1, left, t); }
	for (let j = 0, i = 0; j < side; j++) for (let n = 0; n < side; n++) px[i++] = tone[Math.min(511, Math.max(0, Math.round(from((2 * n + 1) / side - 1, (2 * j + 1) / side - 1) * 511)))];
}

let picture: ImageData | null = null, grain: Grain;
/** Put there whole, px by px: the dots go by the tone under them, and there is nothing to read back from the browser. */
export function paintFace(canvas: HTMLCanvasElement, ink: Ink): void {
	if (!picture) { picture = new ImageData(SIDE, SIDE); grain = sow(SIDE, DOT * SHARP, DENSE / SHARP ** 2); }
	shade(picture.data, SIDE, ink);
	stain(picture.data, grain);
	canvas.getContext('2d')!.putImageData(picture, 0, 0);
}
