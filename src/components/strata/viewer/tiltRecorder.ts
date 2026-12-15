// Phone viewer spike (?tilt=1): a few seconds of the sensor written down as text, to read what the phone really sent
// when something looks wrong on screen. Every sample is kept; the text carries one row every 40 ms plus, in full, the
// rows around every sudden change (a jump of the eye, of the raw tilt, or a gap between events).

/** t (s), alpha, beta, gamma, rawX, rawY (degrees, screen axes), eyeX, eyeY, screen angle. */
export type TiltSample = readonly [number, number, number, number, number, number, number, number, number];

const EVERY = 0.04;
const JUMP_EYE = 0.12, JUMP_RAW = 4, GAP = 0.1;

const row = (s: TiltSample, t0: number, mark: string) => [
	(s[0] - t0).toFixed(3), s[1].toFixed(1), s[2].toFixed(1), s[3].toFixed(1),
	s[4].toFixed(1), s[5].toFixed(1), s[6].toFixed(2), s[7].toFixed(2), s[8].toFixed(0), mark,
].join(',');

export function tiltReport(samples: readonly TiltSample[], header: string): string {
	if (samples.length === 0) return `${header}\n(no samples)`;
	const t0 = samples[0][0];
	const keep = new Map<number, string>();
	let lastKept = -Infinity, jumps = 0;
	for (let i = 0; i < samples.length; i++) {
		const s = samples[i];
		if (s[0] - lastKept >= EVERY) { keep.set(i, keep.get(i) ?? ''); lastKept = s[0]; }
		if (i === 0) continue;
		const p = samples[i - 1];
		const why = [
			Math.hypot(s[6] - p[6], s[7] - p[7]) > JUMP_EYE ? 'EYE' : '',
			Math.hypot(s[4] - p[4], s[5] - p[5]) > JUMP_RAW ? 'RAW' : '',
			s[0] - p[0] > GAP ? 'GAP' : '',
			s[8] !== p[8] ? 'TURN' : '',
		].filter(Boolean).join('+');
		if (!why) continue;
		jumps++;
		for (let k = Math.max(0, i - 3); k <= Math.min(samples.length - 1, i + 3); k++) keep.set(k, keep.get(k) ?? '');
		keep.set(i, `<<${why}`);
	}
	const lines = [...keep.keys()].sort((a, b) => a - b).map(i => row(samples[i], t0, keep.get(i)!));
	const seconds = samples[samples.length - 1][0] - t0;
	return [
		header,
		`samples ${samples.length} in ${seconds.toFixed(1)} s (${(samples.length / Math.max(0.001, seconds)).toFixed(0)} Hz)   jumps ${jumps}`,
		't,alpha,beta,gamma,rawX,rawY,eyeX,eyeY,screen,mark',
		...lines,
	].join('\n');
}
