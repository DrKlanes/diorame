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

/**
 * Tilt in radians about the two screen axes of the DEVICE (not yet turned to the screen's orientation), and the whole
 * angle between the two poses.
 *
 * It is the rotation from `ref` to `now` written as one turn about one axis (rotation vector), split by device axis:
 * the part about the long axis is the sideways tilt, the part about the short axis the up-down tilt, and the part
 * about the screen's normal (a steering-wheel twist) is dropped. Following the screen normal instead (v3.31.6–7) was
 * wrong for the commonest gesture: a phone held leaning back and turned left-right draws a cone with its normal, so
 * the sideways tilt saturated and an up-down tilt nobody made grew in its place.
 */
export function tiltAngles(ref: Mat3, now: Mat3): { x: number; y: number; angle: number } {
	// m = refᵀ · now; only the entries the rotation vector needs.
	const m = (r: number, c: number) => ref[r] * now[c] + ref[3 + r] * now[3 + c] + ref[6 + r] * now[6 + c];
	const trace = m(0, 0) + m(1, 1) + m(2, 2);
	const angle = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2)));
	const sin = Math.sin(angle);
	const k = sin > 1e-6 ? angle / (2 * sin) : 0.5;
	const aboutX = (m(2, 1) - m(1, 2)) * k, aboutY = (m(0, 2) - m(2, 0)) * k;
	return { x: aboutY, y: -aboutX, angle };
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
