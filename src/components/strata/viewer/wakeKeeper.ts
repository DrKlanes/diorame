// Keeps the screen on while someone is looking at a diorama by tilting the device (no touch, so the phone would dim),
// and lets it go a minute after the last movement. Where there is no Wake Lock, it does nothing.

type Sentinel = { release(): Promise<void>; addEventListener(type: 'release', cb: () => void): void };
type WakeLockApi = { request(type: 'screen'): Promise<Sentinel> };

const IDLE_MS = 60_000, POKE_EVERY_MS = 5_000;

export function createWakeKeeper() {
	let lock: Sentinel | null = null, asking = false, timer = 0, pokedAt = -Infinity, wanted = 0;
	const release = () => {
		wanted++;
		window.clearTimeout(timer);
		pokedAt = -Infinity;
		void lock?.release().catch(() => undefined);
		lock = null;
	};
	return {
		/** Someone is looking. Cheap to call on every frame. */
		poke() {
			const now = performance.now();
			if (now - pokedAt < POKE_EVERY_MS) return;
			pokedAt = now;
			window.clearTimeout(timer);
			timer = window.setTimeout(release, IDLE_MS);
			const api = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock;
			if (lock || asking || !api || document.visibilityState !== 'visible') return;
			asking = true;
			const mine = wanted;
			api.request('screen')
				// Released while the request was still out: the lock that arrives is let go at once, or nobody would.
				.then(s => { if (mine !== wanted) { void s.release().catch(() => undefined); return; } lock = s; s.addEventListener('release', () => { if (lock === s) lock = null; }); })
				.catch(() => undefined)
				.then(() => { asking = false; });
		},
		release,
	};
}
