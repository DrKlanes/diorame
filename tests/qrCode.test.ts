// The QR code of «Enviar al móvil» with its hole for the logo (v3.31.50, utils/qrCode.ts). That it still reads was
// measured apart, against the code without a logo (docs/mobile-parallax-investigacion.md §15): here, that the hole stays
// where and as small as it was when that was measured.
import { describe, expect, it } from 'vitest';
import { encode } from 'uqr';
import { qrCode } from '../src/utils/qrCode';
import { newSendRoom } from '../src/utils/sendLink';
import { receiveLinkUrl } from '../src/utils/sendDior';

const HOLE = { w: 11, h: 9 };
const url = receiveLinkUrl('https://diorame.dumaker.com', '/', newSendRoom());
const { size, d } = qrCode(url, HOLE);
const drawn = new Set([...d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map(m => `${m[1]},${m[2]}`));

describe('the QR code with a logo', () => {
	it('is the code of that address at the level that can lose a quarter, but for the hole', () => {
		const whole = encode(url, { ecc: 'Q', border: 3 });
		expect(size).toBe(whole.size);
		let lost = 0;
		for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
			const inHole = Math.abs(x - (size - 1) / 2) <= (HOLE.w - 1) / 2 && Math.abs(y - (size - 1) / 2) <= (HOLE.h - 1) / 2;
			if (inHole) { expect(drawn.has(`${x},${y}`)).toBe(false); lost++; }
			else expect(drawn.has(`${x},${y}`)).toBe(whole.data[y][x]);
		}
		expect(lost).toBe(HOLE.w * HOLE.h);
		expect(lost / (size - 6) ** 2).toBeLessThan(0.07);
	});
});
