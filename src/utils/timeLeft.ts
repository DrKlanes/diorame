// How long a transfer still takes («Enviar al móvil», v3.31.50), from how fast it went lately. No DOM, no clock of its own.

/** Only the last seconds count: mobile data changes speed half-way. */
const WINDOW_MS = 12_000;
/** Less than this says nothing yet: the first pieces leave in a burst. */
const MIN_MS = 2000;

export function createTimeLeft() {
	let seen: { at: number; progress: number }[] = [];
	return {
		/** `progress`: 0–1. Going back means another transfer began (another device scanned the code). */
		push(progress: number, at: number) {
			if (seen.length && progress < seen[seen.length - 1].progress) seen = [];
			seen.push({ at, progress });
			// One reading from before the window stays: the stretch measured never gets shorter than it.
			while (seen.length > 2 && at - seen[1].at >= WINDOW_MS) seen.shift();
		},
		/** Seconds left as of `now`, or null when it cannot be told. With nothing arriving it grows: it does not stay at «5 s». */
		seconds(now: number): number | null {
			if (seen.length < 2) return null;
			const first = seen[0], last = seen[seen.length - 1], ms = now - first.at;
			if (ms < MIN_MS || last.progress <= first.progress) return null;
			return (1 - last.progress) * ms / (last.progress - first.progress) / 1000;
		},
	};
}

/** As it is said: by fives up to a minute and a half, then whole minutes, never less than 2. Rounded up: it is not a promise. */
export function roundedTimeLeft(seconds: number): { unit: 'seconds' | 'minutes'; count: number } {
	const s = Math.max(5, Math.ceil(seconds / 5) * 5);
	return s <= 90 ? { unit: 'seconds', count: s } : { unit: 'minutes', count: Math.ceil(seconds / 60) };
}
