import type { AppState } from '../../../types/strataTypes';
import type { RenderContext } from './renderContext';

/**
 * When a view with blurs of its own stops (softLayer.ts): from its last frame to the one at rest, in a short dissolve.
 *
 * The two are not the same picture. At rest blurCompat.ts blurs on the grid of the screen, and an edge comes out moved by up to
 * a third of the radius depending on where it falls; the blur kept with a layer goes with it and does not move. Cut from one to
 * the other, the layers out of focus twitch. What is left on the canvas is the frame at rest, to the pixel.
 */
const LASTS = 160;

export type SettleFade = {
	/** Has the frame at rest painted aside and starts. False when it cannot: the caller paints it as always. */
	start: (ctx: CanvasRenderingContext2D, rc: RenderContext, paint: (to: CanvasRenderingContext2D) => void) => boolean;
	/** Call on every tick: true while the canvas is its own. `isStill`: nothing has moved since; if not, or if anything has changed, it ends there. */
	step: (ctx: CanvasRenderingContext2D, rc: RenderContext, isStill: boolean) => boolean;
	/** The frame at rest, now. True if it was not there yet. */
	finish: (ctx: CanvasRenderingContext2D) => boolean;
	release: () => void;
};

export function createSettleFade(): SettleFade {
	let rest: HTMLCanvasElement | null = null, state: AppState | null = null, since = 0, shown = 0;
	const release = () => { if (rest) rest.width = rest.height = 0; rest = state = null; };
	const lay = (ctx: CanvasRenderingContext2D, alpha: number) => {
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = alpha;
		ctx.drawImage(rest!, 0, 0);
		ctx.restore();
	};
	const fits = (ctx: CanvasRenderingContext2D) => rest!.width === ctx.canvas.width && rest!.height === ctx.canvas.height;
	const finish = (ctx: CanvasRenderingContext2D) => {
		if (!rest) return false;
		if (fits(ctx)) lay(ctx, 1);
		release();
		return true;
	};
	return {
		start(ctx, rc, paint) {
			const { width, height } = ctx.canvas;
			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			const to = canvas.width === width && canvas.height === height ? canvas.getContext('2d', { alpha: false }) : null;
			if (to) paint(to);
			// The view changed size just as it stopped: what was painted is for a canvas that this one is not yet.
			if (!to || canvas.width !== width || canvas.height !== height) { canvas.width = canvas.height = 0; return false; }
			rest = canvas;
			state = rc.state;
			since = performance.now();
			shown = 0;
			return true;
		},
		step(ctx, rc, isStill) {
			if (!rest) return false;
			const part = Math.min(1, (performance.now() - since) / LASTS);
			if (!isStill || rc.state !== state || !fits(ctx)) { finish(ctx); return false; }
			if (part === 1) return finish(ctx);
			// What the canvas already shows is part of the way there.
			if (part > shown) lay(ctx, (part - shown) / (1 - shown));
			shown = part;
			return true;
		},
		finish,
		release,
	};
}
