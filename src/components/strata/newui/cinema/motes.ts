// The viewfinder: a field of dots seen from the camera that is on, so that how it moves and how fast is known before looking at the
// drawing. It is not the drawing, nor does it read anything of it: its own clock, and each camera in one line.
import type { CinematicType, HandheldIntensity } from '../../../../types/strataTypes';

type Pose = { x: number; y: number; /** How far in, in depths of the field. */ z: number; turn: number; zoom: number };
const REST: Pose = { x: 0, y: 0, z: 0, turn: 0, zoom: 1 };

/** Where the camera is after `t` seconds at speed 1. */
const PATHS: Record<CinematicType, (t: number) => Partial<Pose>> = {
	flat: () => REST,
	orbit: () => REST,
	forward: t => ({ x: Math.sin(t) * 2, y: Math.cos(t * .7) * 2, z: t * .16 }),
	spiral: t => ({ x: Math.cos(t) * 8, y: Math.sin(t) * 8, z: t * .2 }),
	yoyo: t => ({ x: Math.sin(t * 2), z: Math.sin(t * .5) * .8 }),
	pulse: t => ({ x: Math.sin(t * 5) * .5, y: Math.cos(t * 5) * .5, z: t * .2 - Math.cos(t * 3) * .05 }),
	twist: t => ({ z: t * .17, turn: Math.sin(t * .5) * .9 }),
	arc: t => ({ x: Math.sin(t * .4) * 34, z: Math.cos(t * .4) * .16 }),
	crane: t => ({ x: Math.sin(t * .15) * 1.5, y: Math.sin(t * .3) * 26, z: Math.cos(t * .3) * .06 }),
	truck: t => ({ x: Math.sin(t * .2) * 34 }),
	zoom: t => ({ zoom: 1.45 ** Math.sin(t * .4) }),
	storytelling: t => ({ x: Math.sin(t * .35) * 14, y: Math.cos(t * .22) * 10, z: Math.sin(t * .28) * .4 }),
};
const SHAKE: Record<HandheldIntensity, number> = { low: .5, medium: 1, high: 1.8 };

const wave = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
const FIELD = 64, MOTES = Array.from({ length: 64 }, (_, i) => ({ x: (wave(i + 1) - .5) * FIELD, y: (wave(i + 101) - .5) * FIELD, depth: i / 64 }));
const around = (v: number) => ((v + FIELD / 2) % FIELD + FIELD) % FIELD - FIELD / 2;
const between = (v: number) => Math.min(1, Math.max(0, v));

/** Whether the camera goes on its own: in Plana it never does, and in Libre only with the handheld on. */
export const movesAlone = (type: CinematicType, isHandheld: boolean): boolean => type !== 'flat' && (type !== 'orbit' || isHandheld);

export type View = { type: CinematicType; seconds: number; shake: HandheldIntensity | null; shakeSeconds: number; paused: boolean; colour: string };

/** Paints a viewfinder of `r` px of radius in a canvas of `size` px that shows `2 * r`. */
export function paintMotes(ctx: CanvasRenderingContext2D, size: number, r: number, view: View): void {
	const pose = { ...REST, ...PATHS[view.type](view.seconds) }, s = view.shakeSeconds, shake = view.shake && view.type !== 'flat' ? SHAKE[view.shake] : 0;
	const x = pose.x + Math.sin(s * 2.1) * shake + Math.sin(s * 5.3) * shake * .4, y = pose.y + Math.cos(s * 1.7) * shake + Math.sin(s * 6.1) * shake * .4;
	const k = size / (2 * r), cos = Math.cos(pose.turn) * k, sin = Math.sin(pose.turn) * k;
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, size, size);
	ctx.fillStyle = view.colour;
	ctx.setTransform(cos, sin, -sin, cos, size / 2, size / 2);
	ctx.globalAlpha = view.paused ? .32 : 1;
	for (const m of MOTES) {
		const near = ((m.depth + pose.z) % 1 + 1) % 1, scale = (.45 + near * 1.15) * pose.zoom;
		const px = around(m.x - x * scale) * scale, py = around(m.y - y * scale) * scale;
		// They come out of the distance and leave past the eye, and go out before the edge.
		const dot = (.45 + near * 1.75) * Math.min(1, near * 8, (1 - near) * 8) * between((r - 3 - Math.hypot(px, py)) / 4);
		if (dot < .1) continue;
		ctx.beginPath();
		ctx.arc(px, py, dot, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.globalAlpha = 1;
	if (!view.paused) return;
	ctx.setTransform(k, 0, 0, k, size / 2, size / 2);
	ctx.beginPath();
	for (const left of [-6.75, 2.25]) ctx.roundRect(left, -8, 4.5, 16, 1.6);
	ctx.fill();
}
