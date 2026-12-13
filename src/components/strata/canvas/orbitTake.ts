import type { AppState } from '../../../types/strataTypes';
import type { OrbitState } from './cinematicCamera';

// «Grabar toma» of the Órbita camera (v3.31.0): while the artist moves the camera and adjusts the scene, this records what the
// live view shows — the orbit pose after its smoothing, and the app state of each frame — with no pixels. At the end the take
// goes to the CINEMA video (cinemaVideo.ts), which renders it frame by frame at export quality: no cursor, no UI, no dropped
// frames. Only reads the live refs (StrataCanvas registers them); never writes them, never touches the render loop.

/** One live frame of the take: ms since the start, the orbit pose seen, and the state (a reference: AppState is immutable). */
export type TakeSample = { t: number; orbit: OrbitState; state: AppState };
export type OrbitTake = { samples: TakeSample[]; durationMs: number };

/** The longest take, in seconds: the take is a few hundred bytes a frame, the render is what grows. */
export const TAKE_MAX_SECONDS = 60;
/** Shorter than this there is nothing to render (a tap on Stop right after Record). */
export const TAKE_MIN_MS = 500;

type LiveSource = () => { orbit: OrbitState; state: AppState };
let _source: LiveSource | null = null;

/** StrataCanvas hands over its live refs (read only). @returns unregister */
export function registerOrbitTakeSource(source: LiveSource): () => void {
	_source = source;
	return () => { if (_source === source) _source = null; };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Index of the last sample at or before `t` (samples sorted by t). */
function sampleIndexAt(samples: readonly TakeSample[], t: number): number {
	let lo = 0, hi = samples.length - 1;
	if (t <= samples[0].t) return 0;
	if (t >= samples[hi].t) return hi;
	while (hi - lo > 1) {
		const m = (lo + hi) >> 1;
		if (samples[m].t <= t) lo = m; else hi = m;
	}
	return lo;
}

/**
 * The take at `t` ms: the orbit pose interpolated between the two live frames around it (with the target at the pose, so the
 * camera's own smoothing does not move it again), the zoom of orbit (viewZoomOffset, set by wheel, drag and pinch) interpolated
 * too, and every other field as the last live frame had it.
 */
export function takeAt(take: OrbitTake, t: number): { orbit: OrbitState; state: AppState } {
	const s = take.samples;
	const i = sampleIndexAt(s, t);
	const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
	const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
	const azimuth = lerp(a.orbit.azimuth, b.orbit.azimuth, k);
	const elevation = lerp(a.orbit.elevation, b.orbit.elevation, k);
	const orbit: OrbitState = {
		azimuth, elevation, targetAzimuth: azimuth, targetElevation: elevation,
		panOffsetX: lerp(a.orbit.panOffsetX, b.orbit.panOffsetX, k),
		panOffsetY: lerp(a.orbit.panOffsetY, b.orbit.panOffsetY, k),
	};
	const za = a.state.viewZoomOffset ?? 0, zb = b.state.viewZoomOffset ?? 0;
	const state = za === zb ? a.state : { ...a.state, viewZoomOffset: lerp(za, zb, k) };
	return { orbit, state };
}

/** The take is still the Órbita camera of CINEMA (leaving it ends the take). */
export const isOrbitView = (s: Pick<AppState, 'mode' | 'cinematicType'>): boolean => s.mode === 'cinematic' && s.cinematicType === 'orbit';

// --- The take being recorded: a small external store for the pill (OrbitTakePill) and the export menu. ---

export type TakeStatus = { recording: boolean; elapsedMs: number };
type EndReason = 'stopped' | 'limit' | 'left';
type Session = { samples: TakeSample[]; t0: number; raf: number; onEnd: (take: OrbitTake | null, reason: EndReason) => void };

let _session: Session | null = null;
let _status: TakeStatus = { recording: false, elapsedMs: 0 };
const _listeners = new Set<() => void>();
const emit = (s: TakeStatus) => { _status = s; _listeners.forEach(l => l()); };

export const orbitTake = {
	subscribe(l: () => void): () => void { _listeners.add(l); return () => { _listeners.delete(l); }; },
	getStatus(): TakeStatus { return _status; },
	canRecord(): boolean { return !!_source && !_session; },

	/** Starts sampling the live view every frame. `onEnd` gets the take (null when discarded or too short) and why it ended. */
	start(onEnd: Session['onEnd']): boolean {
		if (!_source || _session) return false;
		const session: Session = { samples: [], t0: performance.now(), raf: 0, onEnd };
		_session = session;
		const tick = () => {
			if (_session !== session || !_source) return;
			const { orbit, state } = _source();
			const t = performance.now() - session.t0;
			if (!isOrbitView(state)) { orbitTake.stop('left'); return; }
			session.samples.push({ t, orbit: { ...orbit }, state });
			if (t >= TAKE_MAX_SECONDS * 1000) { orbitTake.stop('limit'); return; }
			if (Math.floor(t / 100) !== Math.floor(_status.elapsedMs / 100)) emit({ recording: true, elapsedMs: t });
			session.raf = requestAnimationFrame(tick);
		};
		emit({ recording: true, elapsedMs: 0 });
		tick();
		return true;
	},

	/** Ends the take and hands it over (or null if it is too short). */
	stop(reason: EndReason = 'stopped'): void {
		const session = _session;
		if (!session) return;
		_session = null;
		cancelAnimationFrame(session.raf);
		emit({ recording: false, elapsedMs: 0 });
		const s = session.samples;
		const durationMs = s.length ? s[s.length - 1].t : 0;
		session.onEnd(s.length >= 2 && durationMs >= TAKE_MIN_MS ? { samples: s, durationMs } : null, reason);
	},

	/** Throws the take away: nothing is rendered. */
	discard(): void {
		const session = _session;
		if (!session) return;
		_session = null;
		cancelAnimationFrame(session.raf);
		emit({ recording: false, elapsedMs: 0 });
	},
};
