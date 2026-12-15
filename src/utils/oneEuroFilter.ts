// 1 € filter (Casiez, Roussel, Vogel, CHI 2012): a low-pass whose cutoff rises with speed. Still hand → low cutoff, no
// jitter; moving hand → high cutoff, no lag. `minCutoff` (Hz) sets the calm, `beta` how fast the cutoff opens.

const alphaFor = (cutoff: number, dt: number): number => {
	const tau = 1 / (2 * Math.PI * cutoff);
	return 1 / (1 + tau / dt);
};

export type OneEuro = { filter(value: number, timeSeconds: number): number; reset(): void };

export function createOneEuro(minCutoff: number, beta: number, dCutoff = 1): OneEuro {
	let prev: number | null = null, prevD = 0, prevT = 0;
	return {
		filter(value, t) {
			if (prev === null) { prev = value; prevD = 0; prevT = t; return value; }
			const dt = t - prevT;
			if (!(dt > 0)) return prev;
			const dRaw = (value - prev) / dt;
			prevD += alphaFor(dCutoff, dt) * (dRaw - prevD);
			const cutoff = minCutoff + beta * Math.abs(prevD);
			prev += alphaFor(cutoff, dt) * (value - prev);
			prevT = t;
			return prev;
		},
		reset() { prev = null; prevD = 0; },
	};
}
