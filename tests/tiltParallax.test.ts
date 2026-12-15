// Phone viewer spike (v3.31.6, ?tilt=1): the pure maths under it — tilt from deviceorientation angles, the 1 € filter and
// the window parallax. Sensors, pixels and frame rate are not covered here: only a phone answers those.
import { describe, it, expect } from 'vitest';
import { orientationMatrix, tiltAngles, toScreenAxes, softClamp } from '../src/utils/tiltMath';
import { createOneEuro } from '../src/utils/oneEuroFilter';
import { buildParallax, coverWindow, frameOnProjection, layerScaleOf, restCameraZ, viewerGuide } from '../src/utils/parallaxFrame';
import { isPhoneScreen } from '../src/hooks/useIsMobile';
import { screenAngleFrom } from '../src/utils/tiltInput';
import { tiltReport, type TiltSample } from '../src/components/strata/viewer/tiltRecorder';

const DEG = 180 / Math.PI;

describe('tiltMath', () => {
	it('same pose → no tilt, whatever the pose', () => {
		for (const [a, b, g] of [[0, 0, 0], [120, 85, -30], [300, -40, 70]]) {
			const m = orientationMatrix(a, b, g);
			const t = tiltAngles(m, m);
			expect(t.x).toBeCloseTo(0, 6); expect(t.y).toBeCloseTo(0, 6); expect(t.angle).toBeCloseTo(0, 6);
		}
	});

	it('flat on a table: gamma is the tilt in x, beta the tilt in y (top edge up → normal towards the bottom)', () => {
		const ref = orientationMatrix(0, 0, 0);
		expect(tiltAngles(ref, orientationMatrix(0, 0, 10)).x * DEG).toBeCloseTo(10, 6);
		expect(tiltAngles(ref, orientationMatrix(0, 0, 10)).y * DEG).toBeCloseTo(0, 6);
		expect(tiltAngles(ref, orientationMatrix(0, 10, 0)).y * DEG).toBeCloseTo(-10, 6);
	});

	it('held upright (beta 80–100°): turning the phone about the vertical moves the tilt smoothly, with no jump', () => {
		for (const beta of [80, 90, 100]) {
			const ref = orientationMatrix(40, beta, 0);
			let prev = tiltAngles(ref, orientationMatrix(40 - 20, beta, 0)).x;
			for (let d = -19.5; d <= 20; d += 0.5) {
				const x = tiltAngles(ref, orientationMatrix(40 + d, beta, 0)).x;
				expect(Math.abs(x - prev) * DEG).toBeLessThan(0.6);
				prev = x;
			}
			// 20° of turn is 20° of tilt (within what beta ≠ 90 takes away), and both sides are mirror images
			const left = tiltAngles(ref, orientationMatrix(60, beta, 0)).x, right = tiltAngles(ref, orientationMatrix(20, beta, 0)).x;
			expect(left).toBeCloseTo(-right, 6);
			expect(Math.abs(left) * DEG).toBeGreaterThan(19);
		}
	});

	it('upright, the raw gamma jumps across beta = 90° while the tilt does not', () => {
		const ref = orientationMatrix(0, 89, 5);
		const a = tiltAngles(ref, orientationMatrix(0, 89.9, 5));
		const b = tiltAngles(ref, orientationMatrix(0, 90.1, 5));
		expect(Math.abs(a.x - b.x) * DEG).toBeLessThan(0.05);
		expect(Math.abs(a.y - b.y) * DEG).toBeLessThan(0.3);
	});

	it('leaning back and turned left-right (Moisés\' gesture, Pixel 8a): sideways tilt only, all the way', () => {
		for (const beta of [30, 45, 60, 75]) {
			const ref = orientationMatrix(0, beta, 0);
			let prev = 0;
			for (let turn = 5; turn <= 80; turn += 5) {
				const t = tiltAngles(ref, orientationMatrix(360 - turn, beta, 0));
				expect(Math.abs(t.y) * DEG).toBeLessThan(1e-6);      // no up-down tilt appears
				expect(Math.abs(t.x) * DEG).toBeGreaterThan(prev);    // and the sideways one keeps growing
				prev = Math.abs(t.x) * DEG;
			}
			expect(prev).toBeCloseTo(80 * Math.sin(beta / DEG), 6);
		}
	});

	it('a steering-wheel twist about the screen normal is no tilt', () => {
		// flat on a table, alpha turns the phone about its own normal
		const t = tiltAngles(orientationMatrix(0, 0, 0), orientationMatrix(50, 0, 0));
		expect(t.x).toBeCloseTo(0, 9); expect(t.y).toBeCloseTo(0, 9); expect(t.angle * DEG).toBeCloseTo(50, 6);
	});

	it('screen axes: at 90° the screen right is the device −y and the screen up is the device +x', () => {
		const p = toScreenAxes(0, 1, 90);
		expect(p.x).toBeCloseTo(-1, 9); expect(p.y).toBeCloseTo(0, 9);
		const q = toScreenAxes(1, 0, 90);
		expect(q.x).toBeCloseTo(0, 9); expect(q.y).toBeCloseTo(1, 9);
		expect(toScreenAxes(0.3, -0.2, 0)).toEqual({ x: 0.3, y: -0.2 });
		const r = toScreenAxes(1, 0, 180);
		expect(r.x).toBeCloseTo(-1, 9);
	});

	it('softClamp is linear near the centre and never reaches ±1', () => {
		expect(softClamp(0.05)).toBeCloseTo(0.05, 3);
		expect(softClamp(5)).toBeLessThan(1); expect(softClamp(-5)).toBeGreaterThan(-1);
	});
});

describe('screen angle', () => {
	it('window.orientation wins: an iPad on its side says angle 0 but window.orientation 90', () => {
		expect(screenAngleFrom(90, 0)).toBe(90);       // Moisés' iPad, landscape
		expect(screenAngleFrom(-90, 0)).toBe(270);     // the other landscape
		expect(screenAngleFrom(0, 0)).toBe(0);
		expect(screenAngleFrom(180, 0)).toBe(180);
		expect(screenAngleFrom(undefined, 270)).toBe(270); // no window.orientation: the standard one
		expect(screenAngleFrom(undefined, undefined)).toBe(0);
	});
});

describe('oneEuroFilter', () => {
	it('a still hand with jitter comes out calmer; a fast move is followed closely', () => {
		const f = createOneEuro(1, 0.02);
		let maxDev = 0;
		for (let i = 0; i < 240; i++) {
			const noisy = 10 + (i % 2 ? 0.2 : -0.2);
			const out = f.filter(noisy, i / 60);
			if (i > 60) maxDev = Math.max(maxDev, Math.abs(out - 10));
		}
		expect(maxDev).toBeLessThan(0.05);

		const g = createOneEuro(1, 0.02);
		let out = 0;
		for (let i = 0; i < 30; i++) out = g.filter(i * 4, i / 60); // 240 units per second
		expect(29 * 4 - out).toBeLessThan(29 * 4 * 0.15);
		// the same ramp through a fixed 1 Hz low-pass lags far more
		const fixed = createOneEuro(1, 0);
		let slow = 0;
		for (let i = 0; i < 30; i++) slow = fixed.filter(i * 4, i / 60);
		expect(29 * 4 - slow).toBeGreaterThan(2 * (29 * 4 - out));
	});

	it('first sample passes through; reset starts again', () => {
		const f = createOneEuro(1, 0);
		expect(f.filter(7, 0)).toBe(7);
		f.filter(9, 0.1);
		f.reset();
		expect(f.filter(3, 5)).toBe(3);
	});
});

describe('parallaxFrame', () => {
	// The example scene: 7 layers, CINEMA_VIEW_DEFAULTS (3840 / −2500 / 1), no point of interest.
	const optics = { focalLength: 3840, viewZoomOffset: -2500, layerSpacingFactor: 1, cameraZ: restCameraZ(7, null) };
	const layers = [0, 1, 2, 3, 4, 5, 6].map(index => ({ index, locked: false }));

	it('rest camera: centre of the stack × 3, plus 1200; a point of interest moves it', () => {
		expect(restCameraZ(7, null)).toBe(-1350 + 1200);
		expect(restCameraZ(7, -150)).toBe(-450 + 1200);
	});

	it('layer scale is renderLayerBody\'s FL / (FL + shapeZ − camZ): moving layers ×3 and seen from the camera, pinned ones neither', () => {
		// back layer: shapeZ 0, camZ = −150 − 2500 → dz 2650
		expect(layerScaleOf({ index: 0, locked: false }, optics)!.scale).toBeCloseTo(3840 / (3840 + 2650), 12);
		// front layer: shapeZ = 6 · −150 · 3 = −2700 → dz = −50
		expect(layerScaleOf({ index: 6, locked: false }, optics)!.scale).toBeCloseTo(3840 / 3790, 12);
		// pinned: its own plane, camera at 0
		expect(layerScaleOf({ index: 2, locked: true }, optics)!.scale).toBeCloseTo(3840 / (3840 - 300), 12);
		expect(layerScaleOf({ index: 0, locked: false }, optics)!.opacity).toBe(1);
	});

	it('behind the near clip → no layer; close to it → fading', () => {
		const near = { ...optics, cameraZ: 0 };
		expect(layerScaleOf({ index: 0, locked: false }, { ...near, viewZoomOffset: 3800 })).toBeNull(); // d = 3840 + 0 − 3800 = 40 ≤ 50
		const fading = layerScaleOf({ index: 0, locked: false }, { ...near, viewZoomOffset: 3690 })!; // d = 150
		expect(fading.opacity).toBeCloseTo(0.5, 9);
	});

	it('the layer that moves most travels exactly amplitude × short side at full tilt, and the convergence plane does not move', () => {
		for (const conv of [0, 0.35, 0.5, 1]) {
			const p = buildParallax(layers, optics, 1000, 0.05, conv);
			const travel = p.layers.map(l => Math.abs(p.offset(l, 1, 0).x));
			expect(Math.max(...travel)).toBeCloseTo(50, 9);
			const sMin = p.layers[0].scale, sMax = p.layers[6].scale;
			expect(p.s0).toBeCloseTo(sMin + conv * (sMax - sMin), 12);
		}
		const back = buildParallax(layers, optics, 1000, 0.05, 0);
		expect(back.offset(back.layers[0], 1, 1)).toEqual({ x: 0, y: 0 });
		expect(back.margin(back.layers[0])).toBe(0);
	});

	it('layers in front of the plane move against the eye, layers behind move with it', () => {
		const p = buildParallax(layers, optics, 1000, 0.05, 0.5);
		expect(p.offset(p.layers[6], 1, 0).x).toBeLessThan(0);
		expect(p.offset(p.layers[0], 1, 0).x).toBeGreaterThan(0);
		expect(p.offset(p.layers[6], -1, 0).x).toBeCloseTo(-p.offset(p.layers[6], 1, 0).x, 12);
	});

	it('margin: what the eye uncovers of a layer, in that layer\'s own units', () => {
		const p = buildParallax(layers, optics, 1000, 0.05, 0);
		const front = p.layers[6];
		// on screen the front layer moves 50; in its own units that is 50 / its scale
		expect(p.margin(front)).toBeCloseTo(50 / front.scale, 9);
	});

	it('pinned layers never move and do not set the range; a single plane gives no parallax', () => {
		const withPinned = buildParallax([...layers.slice(0, 6), { index: 6, locked: true }], optics, 1000, 0.05, 1);
		const pinned = withPinned.layers.find(l => l.locked)!;
		expect(withPinned.offset(pinned, 1, 1)).toEqual({ x: 0, y: 0 });
		expect(withPinned.s0).toBeCloseTo(withPinned.layers[5].scale, 12);
		const one = buildParallax([{ index: 3, locked: false }], optics, 1000, 0.05, 0.5);
		expect(one.eMax).toBe(0);
	});
});

describe('mobile gate: a phone on its side is still a phone, a tablet never is', () => {
	it('touch-first and a screen whose short side is under 600 px', () => {
		expect(isPhoneScreen(true, 844, 390)).toBe(true);    // iPhone, landscape
		expect(isPhoneScreen(true, 390, 844)).toBe(true);    // iPhone, portrait
		expect(isPhoneScreen(true, 956, 440)).toBe(true);    // the largest iPhone
		expect(isPhoneScreen(true, 1133, 744)).toBe(false);  // iPad mini
		expect(isPhoneScreen(true, 960, 600)).toBe(false);   // 8" Android tablet
		expect(isPhoneScreen(true, 1366, 1024)).toBe(false); // iPad Pro
		expect(isPhoneScreen(false, 800, 500)).toBe(false);  // a small desktop screen with a mouse
	});
});

describe('tiltRecorder', () => {
	it('keeps one row every 40 ms and, in full, the rows around a jump', () => {
		const samples: TiltSample[] = [];
		for (let i = 0; i < 120; i++) samples.push([10 + i / 120, 0, 45, i * 0.1, i * 0.1, 0, i * 0.005, i >= 60 ? 0.5 : 0, 0]);
		const text = tiltReport(samples, 'head');
		const lines = text.split('\n');
		expect(lines[0]).toBe('head');
		expect(lines[1]).toContain('samples 120');
		expect(lines[1]).toContain('jumps 1');
		expect(lines.filter(l => l.endsWith('<<EYE'))).toHaveLength(1);
		expect(lines.find(l => l.endsWith('<<EYE'))!.startsWith('0.500')).toBe(true);
		// 1 s at 25 rows per second, plus the six neighbours of the jump
		expect(lines.length - 3).toBeGreaterThanOrEqual(25);
		expect(lines.length - 3).toBeLessThanOrEqual(34);
		expect(tiltReport([], 'head')).toContain('no samples');
	});
});

describe('viewer guide: the editor draws what the viewer shows', () => {
	const optics = { focalLength: 1500, viewZoomOffset: 0, layerSpacingFactor: 1, cameraZ: restCameraZ(5, null) };
	const layers = [0, 1, 2, 3, 4].map(index => ({ index, locked: false }));
	const rect = { x: -700, y: -350, w: 1600, h: 900 };
	const centre = { x: 40, y: -25 };

	it('coverWindow is the largest rectangle of the screen\'s shape centred in the box', () => {
		const tall = coverWindow({ x: 10, y: 20, w: 1600, h: 900 }, 9 / 19.5);
		expect(tall.h).toBeCloseTo(900, 9);
		expect(tall.w / tall.h).toBeCloseTo(9 / 19.5, 9);
		expect(tall.x + tall.w / 2).toBeCloseTo(810, 9);
		const wide = coverWindow({ x: 0, y: 0, w: 900, h: 1600 }, 4 / 3);
		expect(wide.w).toBeCloseTo(900, 9);
		expect(wide.y + wide.h / 2).toBeCloseTo(800, 9);
	});

	// The viewer's own arithmetic (bakeLayers.layoutFor + drawViewerFrame), written out: a screen W × H filled by the frame.
	for (const [W, H] of [[1080, 2340], [2048, 1536]] as const) {
		it(`matches the viewer's window and travel on a ${W} × ${H} screen, layer by layer`, () => {
			const box = frameOnProjection(rect, centre, buildParallax(layers, optics, 1, 0, 0.7).s0);
			const coverFit = Math.max(W / box.w, H / box.h);
			const viewX = box.x + box.w / 2, viewY = box.y + box.h / 2;
			const parallax = buildParallax(layers, optics, Math.min(W, H) / coverFit, 0.16, 0.7);
			for (const l of parallax.layers) {
				const g = viewerGuide(rect, centre, optics, layers, l.index, W / H, 0.16, 0.7)!;
				// A layer's point on screen: W/2 + ((world − centre) · scale − view) · fit. Its edges at 0 and W:
				const left = centre.x + (viewX - W / (2 * coverFit)) / l.scale, top = centre.y + (viewY - H / (2 * coverFit)) / l.scale;
				expect(g.window.x).toBeCloseTo(left, 6);
				expect(g.window.y).toBeCloseTo(top, 6);
				expect(g.window.w).toBeCloseTo(W / (coverFit * l.scale), 6);
				expect(g.window.h).toBeCloseTo(H / (coverFit * l.scale), 6);
				expect(g.margin).toBeCloseTo(parallax.margin(l), 9);
			}
		});
	}

	it('the plane that stays still sees the frame itself, cut to the screen\'s shape', () => {
		const seen = layers.filter(l => layerScaleOf(l, optics));
		const g = viewerGuide(rect, centre, optics, layers, seen[seen.length - 1].index, 16 / 9, 0.16, 1)!;
		expect(g.margin).toBeCloseTo(0, 9);
		expect(g.window.x).toBeCloseTo(rect.x, 6);
		expect(g.window.y).toBeCloseTo(rect.y, 6);
		expect(g.window.w).toBeCloseTo(rect.w, 6);
		expect(g.window.h).toBeCloseTo(rect.h, 6);
	});

	it('nearer layers show less of themselves, and the plane that stays still needs no margin', () => {
		// Only the layers in front of the near clip: the viewer draws no other.
		const seen = layers.filter(l => layerScaleOf(l, optics));
		const gs = seen.map(l => viewerGuide(rect, centre, optics, layers, l.index, 4 / 3, 0.16, 1)!);
		expect(gs.length).toBeGreaterThan(2);
		for (let i = 1; i < gs.length; i++) expect(gs[i].window.w).toBeLessThan(gs[i - 1].window.w);
		expect(gs[gs.length - 1].margin).toBeCloseTo(0, 9);
		expect(gs[0].margin).toBeGreaterThan(0);
	});
});
