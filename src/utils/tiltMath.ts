// Phone tilt as two small angles (docs/mobile-parallax-investigacion.md §2.1). deviceorientation gives Euler angles, and
// gamma flips when the phone is held upright (beta near 90°): so the angles become a rotation matrix, and the tilt is
// where the screen's normal points as seen from the pose taken as centre. Pure: no window, no events.

/** Row-major 3×3: device axes → earth axes. */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

const RAD = Math.PI / 180;

/** W3C DeviceOrientation: R = Rz(alpha) · Rx(beta) · Ry(gamma), angles in degrees. */
export function orientationMatrix(alpha: number, beta: number, gamma: number): Mat3 {
	const a = alpha * RAD, b = beta * RAD, g = gamma * RAD;
	const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
	return [
		cA * cG - sA * sB * sG, -cB * sA, cG * sA * sB + cA * sG,
		cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB,
		-cB * sG, sB, cB * cG,
	];
}

/**
 * The screen normal of pose `now` in the axes of pose `ref`: (0, 0, 1) when they match. x grows towards the device's
 * right edge, y towards its top edge.
 */
export function relativeNormal(ref: Mat3, now: Mat3): { x: number; y: number; z: number } {
	const vx = now[2], vy = now[5], vz = now[8];
	return {
		x: ref[0] * vx + ref[3] * vy + ref[6] * vz,
		y: ref[1] * vx + ref[4] * vy + ref[7] * vz,
		z: ref[2] * vx + ref[5] * vy + ref[8] * vz,
	};
}

/** Tilt in radians about the two screen axes of the DEVICE (not yet turned to the screen's orientation). */
export function tiltAngles(ref: Mat3, now: Mat3): { x: number; y: number; facing: number } {
	const n = relativeNormal(ref, now);
	return { x: Math.atan2(n.x, n.z), y: Math.atan2(n.y, n.z), facing: n.z };
}

/**
 * Device axes → screen axes. `screenAngle` is screen.orientation.angle (0, 90, 180, 270): at 90 the device's top edge is
 * on the left of the picture, so the screen's right is the device's −y.
 */
export function toScreenAxes(x: number, y: number, screenAngle: number): { x: number; y: number } {
	const a = screenAngle * RAD;
	const c = Math.cos(a), s = Math.sin(a);
	return { x: x * c - y * s, y: x * s + y * c };
}

/** Linear near 0, never past ±1: no hard stop at the end of the travel. */
export const softClamp = (v: number): number => Math.tanh(v);
