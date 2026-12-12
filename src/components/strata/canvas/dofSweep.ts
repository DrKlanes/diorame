// DoF «Barrido» (rack-focus sweep): the focus rests on each visible layer with content, then pulls to the next one with
// an ease-in-out, front → back → front (ping-pong, so the pull is always between neighbours, as a focus puller works
// between two subjects). Pure: renderPipeline reads it with the clock of the handheld shake (seconds of CINEMA, the
// cinematic speed does not scale it; exports advance it by exactly 1 / fps per frame, so a clip is the same every time).

export const DOF_SWEEP_HOLD_MIN = 1.5;
export const DOF_SWEEP_HOLD_MAX = 8;
// The pull takes this share of each layer's time, never more than PULL_MAX seconds: a long hold keeps a brisk pull.
const PULL_SHARE = 0.4;
const PULL_MAX = 1.4;

const easeInOutCubic = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** From → to layer indices and the eased progress of the pull between them (0 while resting). null without layers. */
export function dofSweepAt(seconds: number, layers: readonly number[], holdSeconds: number): { from: number; to: number; k: number } | null {
	const n = layers.length;
	if (n === 0) return null;
	if (n === 1) return { from: layers[0], to: layers[0], k: 0 };
	const step = Math.min(DOF_SWEEP_HOLD_MAX, Math.max(DOF_SWEEP_HOLD_MIN, holdSeconds || 0));
	const pull = Math.min(PULL_MAX, step * PULL_SHARE);
	const legs = 2 * (n - 1);
	const t = ((seconds % (legs * step)) + legs * step) % (legs * step);
	const leg = Math.floor(t / step);
	const into = t - leg * step;
	const at = (i: number) => layers[i <= n - 1 ? i : legs - i];
	const from = at(leg);
	const to = at((leg + 1) % legs);
	const rest = step - pull;
	return { from, to, k: into <= rest ? 0 : easeInOutCubic((into - rest) / pull) };
}
