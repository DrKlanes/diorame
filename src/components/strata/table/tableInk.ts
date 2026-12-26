// «Tinta viva» on the table (docs/tinta-viva.md): Apple's viewer cannot draw a stroke again, so the ink walks there in a few
// poses painted beforehand and shown in turn. The poses of a stroke and which one is on at a moment.
// The arithmetic is CINEMA's own (canvas/livingInk.ts); no canvas here.
import { inkHalfWidths, inkOutline, inkSpeed, INK_CAP, type InkBase } from '../canvas/livingInk';
import { inkFrameOf } from '../canvas/livingInkFrame';
import { stateOf, type DiorProject } from '../canvas/diorRender';
import type { Point } from '../../../types/strataTypes';

/** Five, and what stays still, are the six channels of two pictures: as many as a still layer takes (inkSheets.ts). */
export const INK_POSES = 5;
/** Seconds each one is on: whole frames of the file (16 of 60), and whole turns in its loop (9 in 12 s). */
export const INK_STEP = 16 / 60;

/** `quiet`: the ink as it was drawn goes along with the poses. Android's, where it can be turned off over the camera. */
export type LivingInk = { force: number; mark: number; quiet?: boolean };

/** The drawing's own strength and size of mark, also with the effect off in it: it can be turned on for the table alone. */
export function livingInkOf(project: DiorProject): LivingInk {
	const { force, mark } = inkFrameOf(stateOf(project), 0);
	return { force, mark };
}

/**
 * The outline of a stroke in a pose. The ink walks at CINEMA's speed and meanwhile gives way to the same ink one turn back, so
 * the pose after the last IS the first. Unlike the loop of an export (livingInkFrame.ts) it gives way at an even pace: with
 * so few poses, an eased one would change more in the middle of the turn than where it closes, and that is what gives a loop away.
 */
export function inkPose(base: InkBase, layerIndex: number, pose: number, { force, mark }: LivingInk): Point[] {
	const speed = inkSpeed(base, layerIndex), a = pose / INK_POSES * Math.PI / 2;
	const left = new Float32Array(base.m), right = new Float32Array(base.m);
	inkHalfWidths(base, speed * pose * INK_STEP, speed * INK_POSES * INK_STEP, force, mark, Math.sin(a) / (Math.sin(a) + Math.cos(a)), left, right);
	const out: Point[] = Array.from({ length: 2 * INK_CAP + 2 * base.m }, () => ({ x: 0, y: 0 }));
	inkOutline(base, left, right, out);
	return out;
}

/** Half the widest a stroke can get, from its axis: the most the noises of inkHalfWidths add up to. */
export const inkReach = (base: InkBase, force: number): number => base.th / 2 * (1 + 0.32 * force) * (1 + 0.23 * force);

/** The pose that is on at a moment, s. They change half a step off zero: where the file's loop closes, nothing changes. */
export const inkPoseAt = (t: number): number => Math.floor(t / INK_STEP + 0.5) % INK_POSES;
