import { encode } from 'uqr';

/** White margin around the code, in modules. The standard asks for 4; 3 has read well on every device tried. */
const BORDER = 3;

/** A QR code as one SVG path, with a hole in the middle for the logo (v3.31.50): `hole` in modules, odd, or the hole
 *  would not be centred. Level Q can lose a quarter of itself and still be read; the hole takes ~6 %. */
export function qrCode(text: string, hole: { w: number; h: number }) {
	const { size, data } = encode(text, { ecc: 'Q', border: BORDER });
	const x0 = (size - hole.w) / 2, y0 = (size - hole.h) / 2;
	let d = '';
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
		const inHole = x >= x0 && x < x0 + hole.w && y >= y0 && y < y0 + hole.h;
		if (data[y][x] && !inHole) d += `M${x} ${y}h1v1h-1z`;
	}
	return { size, d };
}
