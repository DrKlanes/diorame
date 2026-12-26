// DoF «Barrido» (rack-focus sweep): the focus plane travels through the visible layers with content, front → back → front
// (ping-pong, so it always moves between neighbours), in one continuous motion that slows down near each layer without
// stopping: every layer is sharp for a moment that is long enough to read, though it is 1 px thick. renderPipeline
// reads it with the clock of the handheld shake (seconds of CINEMA, not scaled by the cinematic speed; exports advance it
// by exactly 1 / fps per frame, so a clip is the same every time).

export const DOF_SWEEP_HOLD_MIN = 1.5;
export const DOF_SWEEP_HOLD_MAX = 8;
// Only «Recorrido» goes under the slider's minimum: a fast camera's tour is too short for a whole trip at 1.5 s per layer
// (22 s for ten layers at speed 3), and a sweep cut short would show at the seam.
const DOF_SWEEP_HOLD_FLOOR = 1;
// Speed at a layer = (1 − LINGER) × the mean speed, peak (1 + LINGER) × halfway: continuous, never a stop.
export const DOF_SWEEP_LINGER = 0.85;

const linger = (f: number): number => f - DOF_SWEEP_LINGER * Math.sin(2 * Math.PI * f) / (2 * Math.PI);

export const dofSweepHold = (holdSeconds: number): number => Math.min(DOF_SWEEP_HOLD_MAX, Math.max(DOF_SWEEP_HOLD_FLOOR, holdSeconds || DOF_SWEEP_HOLD_MIN));

// The live view keeps its place when «Tiempo por capa» changes: the phase is seconds / hold, so a new hold at second 40
// would throw the focus several layers away, and dragging the slider ran it through every layer. The offset absorbs
// each change. Exports compute seconds / hold alone (a clip from the start begins on the first layer, every time).
const live = { hold: 0, offset: 0 };
export function dofSweepLivePhase(seconds: number, hold: number): number {
	if (live.hold !== 0 && live.hold !== hold) live.offset += seconds / live.hold - seconds / hold;
	live.hold = hold;
	return seconds / hold + live.offset;
}

/** From → to layer indices and the progress between them (0 on `from`), at `phase` (in layers travelled). null without layers. */
export function dofSweepAt(phase: number, layers: readonly number[]): { from: number; to: number; k: number } | null {
	const n = layers.length;
	if (n === 0) return null;
	if (n === 1) return { from: layers[0], to: layers[0], k: 0 };
	const legs = 2 * (n - 1);
	const p = ((phase % legs) + legs) % legs;
	const leg = Math.floor(p);
	const at = (i: number) => layers[i <= n - 1 ? i : legs - i];
	return { from: at(leg), to: at((leg + 1) % legs), k: linger(p - leg) };
}
