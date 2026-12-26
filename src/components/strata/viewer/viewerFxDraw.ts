// The viewer's FX at draw time (which ones and why: utils/viewerFx.ts). All of them work on the baked layers:
// nothing here rasterizes a stroke again.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { PARTICLE_COUNT } from '../../../constants/renderConstants';
import { createParticles, renderParticles, type Particle } from '../canvas/renderParticles';
import { shapeWiggle } from '../canvas/shapeWiggle';
import type { ViewerFx } from '../../../utils/viewerFx';
import { inkPoseAt } from '../table/tableInk';
import type { InkPoses } from './viewerInk';

// The editor's grunge texture is 5760 × 4320 (13 MB to fetch, ~100 MB decoded): not for a phone. This is the same
// picture at half its size: what the editor draws on a screen of up to ~2050 device px of diagonal (its «fine grain»
// scale is 0.5). On a bigger one both are enlarged to cover it, and this one comes out a little softer.
const GRUNGE_URL = '/viewer/grunge.webp';
// Always CINEMA's lightest level, whatever the drawing's own (Moisés, 16 Dec 2026: on a phone the others weigh too much).
const GRUNGE_ALPHA = 0.15;
// Always CINEMA's middle level (4 px of amplitude), whatever the drawing's own: a whole layer moving the 2 px of the
// lowest one goes unseen (Moisés, 16 Dec 2026).
const WIGGLE_AMOUNT = 0.5;
// PARTICLES_FRAME_MS: a little under two 60 Hz frames, so the timestamps' jitter does not skip every other one.
const GRUNGE_STEP_MS = 350, WIGGLE_STEP_MS = 250, PARTICLES_FRAME_MS = 30, EDITOR_FRAME_MS = 1000 / 60;

/** What one frame needs of the FX: built by the runtime, read by drawViewerFrame. */
export type FrameFx = {
	/** Shift of a layer, device px. */
	wiggle: ((layerIndex: number) => { x: number; y: number }) | null;
	/** Paints the particles that float at a layer's depth (its position: its index while none is moved), with that layer's projection. */
	particles: ((ctx: CanvasRenderingContext2D, position: number, project: (x: number, y: number) => { x: number; y: number; scale: number; opacity: number }) => void) | null;
	/** What to paint in the place of a layer's bitmap: its ink in the pose that is on. undefined: that one does not walk. */
	ink: ((canvas: HTMLCanvasElement) => HTMLCanvasElement | undefined) | null;
};

export function createViewerFxRuntime(onAsset: () => void) {
	let particles: Particle[] | null = null;
	let grunge: HTMLImageElement | null = null, grungeAsked = false;
	let lastGrunge = -1, lastWiggle = -1, lastPose = -1, lastParticles = 0, disposed = false;
	const shift = { x: 0, y: 0 };

	return {
		/** True when the FX alone ask for a new frame at `now` (nothing else moved). Asked every tick: it also fetches the texture.
		 *  `poses`: those of the ink that walks, null while there are none. */
		due(fx: ViewerFx, now: number, poses: InkPoses | null): boolean {
			if (fx.grunge !== null && !grungeAsked) {
				grungeAsked = true;
				const img = new Image();
				img.onload = () => { if (!disposed) { grunge = img; onAsset(); } };
				img.src = GRUNGE_URL;
			}
			return (fx.grunge !== null && grunge !== null && Math.floor(now / GRUNGE_STEP_MS) !== lastGrunge)
				|| (fx.wiggle !== null && Math.floor(now / WIGGLE_STEP_MS) !== lastWiggle)
				|| (fx.ink && !!poses?.size && inkPoseAt(now / 1000) !== lastPose)
				|| (fx.particles !== null && now - lastParticles >= PARTICLES_FRAME_MS);
		},
		/** The frame's FX. `drawn`: layers in this frame (renderParticles moves the particles one step for each);
		 *  `total`: layers of the scene, which sets their speed whatever the framing leaves out. */
		frame(fx: ViewerFx, now: number, drawn: number, total: number, poses: InkPoses | null): FrameFx {
			lastWiggle = Math.floor(now / WIGGLE_STEP_MS);
			const pose = lastPose = inkPoseAt(now / 1000);
			const wiggleFrame = lastWiggle, wiggles = fx.wiggle !== null;
			let paint: FrameFx['particles'] = null;
			if (fx.particles) {
				const list = particles ??= createParticles(PARTICLE_COUNT), opts = fx.particles;
				// The editor moves them one step per layer and per frame, at 60 Hz. Here a frame comes every 8 to 33 ms and
				// renderParticles moves them one step per layer drawn: the difference with the time gone by is added (or taken),
				// and they are wrapped here, as renderParticles does, so a step back never leaves one outside its field.
				const extra = lastParticles ? Math.min(8, (now - lastParticles) / EDITOR_FRAME_MS) * total - drawn : 0;
				if (extra !== 0) for (const p of list) {
					p.x += p.vx * extra; p.y += p.vy * extra; p.rotation += p.rotationSpeed * extra;
					if (p.x > 1500) p.x -= 3000; else if (p.x < -1500) p.x += 3000;
					if (p.y > 1000) p.y -= 2000; else if (p.y < -1000) p.y += 2000;
				}
				lastParticles = now;
				paint = (ctx, position, project) => { renderParticles(ctx, list, project, { z: position * -BASE_DEPTH_STEP, intensity: opts.intensity, type: opts.type, size: opts.size }); };
			}
			return {
				wiggle: !wiggles ? null : layerIndex => { shapeWiggle(`layer-${layerIndex}`, wiggleFrame, WIGGLE_AMOUNT, 1, false, 1, shift, true); return shift; },
				particles: paint,
				ink: fx.ink && poses ? canvas => poses.get(canvas)?.[pose] : null,
			};
		},
		/** The grunge overlay over the finished frame: one pass, as postProcessing.ts's applyGrunge, with the light texture. */
		grunge(ctx: CanvasRenderingContext2D, fx: ViewerFx, now: number): void {
			if (fx.grunge === null || !grunge) return;
			const step = lastGrunge = Math.floor(now / GRUNGE_STEP_MS);
			const W = ctx.canvas.width, H = ctx.canvas.height;
			const rand = (n: number) => { const x = Math.sin(step * 123.456 + n) * 10000; return x - Math.floor(x); };
			const diag = Math.hypot(W, H), side = Math.min(grunge.width, grunge.height);
			const scale = Math.max(1, diag * 1.05 / side), safe = Math.max(0, side * scale - diag) / 2;
			ctx.save();
			ctx.globalCompositeOperation = 'overlay';
			ctx.globalAlpha = GRUNGE_ALPHA;
			ctx.translate(W / 2, H / 2);
			ctx.rotate(rand(1) * Math.PI * 2);
			ctx.translate((rand(2) - 0.5) * 2 * safe * 0.9, (rand(3) - 0.5) * 2 * safe * 0.9);
			ctx.scale(scale * (rand(4) > 0.5 ? 1 : -1), scale * (rand(5) > 0.5 ? 1 : -1));
			ctx.drawImage(grunge, -grunge.width / 2, -grunge.height / 2);
			ctx.restore();
		},
		dispose() { disposed = true; particles = null; grunge = null; },
	};
}
