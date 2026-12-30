// Numbers as a short text: each as what it differs from the one before, in units, five bits to a character. A sample of the
// hand takes some ten characters; as {"x":…,"y":…} it takes four times that.
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Map([...DIGITS].map((c, i) => [c, i]));

/** `lanes`: how many series are interleaved (2: x and y in turns). `unit`: how many of them make one. */
export function pack(values: readonly number[], lanes: number, unit: number): string {
	const last = new Array<number>(lanes).fill(0);
	let out = '';
	values.forEach((value, i) => {
		const now = Math.round(value * unit), step = now - last[i % lanes];
		last[i % lanes] = now;
		// The sign goes in the last bit. Divided, not shifted: there may be more than 32.
		let left = step < 0 ? -2 * step - 1 : 2 * step;
		do {
			const five = left % 32;
			left = Math.floor(left / 32);
			out += DIGITS[five + (left ? 32 : 0)];
		} while (left);
	});
	return out;
}

/** Null when it is not something `pack` wrote. */
export function unpack(text: string, lanes: number, unit: number): number[] | null {
	const last = new Array<number>(lanes).fill(0), out: number[] = [];
	let value = 0, place = 1;
	for (const c of text) {
		const digit = VALUE.get(c);
		if (digit === undefined) return null;
		value += digit % 32 * place;
		if (digit >= 32) { place *= 32; if (place > 2 ** 50) return null; continue; }
		const lane = out.length % lanes;
		last[lane] += value % 2 ? -(value + 1) / 2 : value / 2;
		out.push(last[lane] / unit);
		value = 0;
		place = 1;
	}
	return place === 1 && out.length % lanes === 0 && out.every(Number.isFinite) ? out : null;
}
