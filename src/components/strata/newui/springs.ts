// Everything the new interface moves in JavaScript moves with the same critically damped spring: it arrives without bouncing
// and can be turned around halfway. Outside React, on a requestAnimationFrame of its own that only runs while something moves.

export type Spring = { x: number; to: number; v: number; k: number; paint: () => void };

const STEP = .004, STILL = .002, SLOW = .02;
const moving = new Set<Spring>();
let frame = 0, last = 0, held = false;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const spring = (x: number, k: number, paint: () => void): Spring => ({ x, to: x, v: 0, k, paint });

function tick(now: number) {
	const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)), n = Math.ceil(dt / STEP), h = dt / n;
	last = now;
	const paints = new Set<() => void>();
	for (const s of moving) {
		const c = 2 * Math.sqrt(s.k);
		for (let i = 0; i < n; i++) { s.v += (-s.k * (s.x - s.to) - c * s.v) * h; s.x += s.v * h; }
		if (Math.abs(s.x - s.to) < STILL && Math.abs(s.v) < SLOW) { s.x = s.to; s.v = 0; moving.delete(s); }
		paints.add(s.paint);
	}
	for (const paint of paints) paint();
	frame = moving.size ? requestAnimationFrame(tick) : 0;
}

/** Sends a spring somewhere. While the interface is held (a stroke is on) it only takes note. */
export function pull(s: Spring, to: number, k = s.k): void {
	s.to = to; s.k = k;
	if (s.x === to && !s.v) return;
	moving.add(s);
	if (calm?.matches) { if (!held) settle(); return; }
	if (!frame && !held) { last = performance.now(); frame = requestAnimationFrame(tick); }
}

export function place(s: Spring, x: number): void { s.x = s.to = x; s.v = 0; moving.delete(s); }

/** Everything at its destination, in one paint. */
function settle(): void {
	const paints = new Set<() => void>();
	for (const s of moving) { s.x = s.to; s.v = 0; paints.add(s.paint); }
	moving.clear();
	for (const paint of paints) paint();
}

/** A stroke has started: nothing of this runs until `release`, so a frame of the stroke never pays for the interface. */
export function hold(): void { held = true; cancelAnimationFrame(frame); frame = 0; }
export function release(): void { held = false; settle(); }

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
