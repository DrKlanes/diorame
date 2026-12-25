import { BLUR_COMPAT_K } from './blurCompat';
import { layerDofBlur, type ComposeLayerOpts } from './composeLayer';
import { fogAt, fogColor, glowLook } from './layerEffects';
import { useNativeBlur } from './postProcessing';

/**
 * The glow and the depth of field of a layer that moves, where the browser cannot blur a canvas (Safari; docs/efectos-ipad.md).
 *
 * blurCompat.ts blurs by halving a picture and rebuilding it, and mixes two of those levels to reach any radius. At rest it does
 * so with the whole canvas, for each effect, layer and frame. Here the levels are made once, from the layer's own picture
 * (movingPictures.ts), and kept with it: another radius is another mix of the two, and another place is only a drawImage.
 */

/** How a blur is laid on the frame. `isLayer`: it stands for the layer (depth of field); if not, it goes under it (glow). */
export type LayerBlur = { radius: number; mode: GlobalCompositeOperation; alpha: number; isLayer: boolean; tint: Tint };
/** What covers the ink before it is blurred: `alpha` of a grey, or almost. */
type Tint = { color: [number, number, number]; alpha: number };
/** The sides where the picture was cut and its ink goes on. */
export type Cut = { left: boolean; top: boolean; right: boolean; bottom: boolean };
type MakeCanvas = (w: number, h: number) => HTMLCanvasElement | null;
type Mix = { canvas: HTMLCanvasElement; lo: number; sigma: number; tint: Tint };

/** A narrower blur than this, in px, is not a level of anything: it is done as at rest. */
const LEAST_RADIUS = 2 * BLUR_COMPAT_K;
/** A blur is mixed again when it is this much wider or narrower: about one level of 255 on the hardest edge. */
const SEEN = 0.015;
/** The ink texture (canvasUtils.ts, createInkTexture) once blurred: black, half its strongest. */
const INK_TEXTURE = 4.5 / 255;
/** Room around the ink for its blur, in cells of the level: what is beyond is nothing. */
const MARGIN = 3;

/** The size a level is kept at, in halvings of the picture: small enough to cost nothing, fine enough to be stretched without its cells showing. */
const keptAt = (l: number): number => l <= 2 ? 1 : l === 3 ? 2 : l - 2;

/** What a picture halved `l` times and rebuilt up to `s` spreads, in px²: the averages, the doublings and the last stretch. */
const spread = (l: number, s: number): number => l === 0 ? 0 : (4 ** l - 1) / 12 + (4 ** l - 4 ** s) / 4 + 4 ** s / 6;

/** What applyBlurCompat spreads with this radius, in px². */
export function spreadAtRest(radius: number): number {
	const level = Math.log2(Math.max(1, radius / BLUR_COMPAT_K)), lo = Math.floor(level);
	return spread(lo, Math.min(1, lo)) * (1 - level + lo) + spread(lo + 1, 1) * (level - lo);
}

/** The two levels that spread `wanted` px² between them, `lo` and the next one, and how much of the second. */
export function levelsFor(wanted: number): { lo: number; mix: number } {
	let lo = 1;
	while (spread(lo + 1, keptAt(lo + 1)) <= wanted) lo++;
	const from = spread(lo, keptAt(lo)), to = spread(lo + 1, keptAt(lo));
	return { lo, mix: Math.min(1, Math.max(0, (wanted - from) / (to - from))) };
}

/** The side of a level of a picture `side` px long, kept at 1/2^s. */
const sideOf = (side: number, l: number, s: number): number => Math.ceil(side / 2 ** l + 2 * MARGIN) * 2 ** (l - s);

/** The blurs of a layer in this frame that its picture can give, in the order they are laid; none where the browser blurs by itself. */
export function movingBlurs(opts: ComposeLayerOpts): LayerBlur[] {
	if (useNativeBlur() || !opts.fxEnabled || opts.dofPrint) return [];
	const { glow } = opts.postProcessing, dof = layerDofBlur(opts), on = opts.postProcessingEnabled;
	const fog = on.fog ? fogAt(opts.postProcessing.fog, opts.fogDepth) : 0, ink = opts.shapePattern ? INK_TEXTURE : 0;
	const alpha = 1 - (1 - ink) * (1 - Math.min(1, fog)), of = parseInt(fogColor(opts.isDarkMode).slice(1), 16);
	const tint: Tint = { alpha, color: [of >> 16, of >> 8 & 255, of & 255].map(v => alpha > 0 ? Math.round(v * fog / alpha) : 0) as Tint['color'] };
	const blurs: LayerBlur[] = [];
	if (on.glow && glow > 0.01) blurs.push({ ...glowLook(glow, dof, opts.isDarkMode, opts.scale), isLayer: false, tint });
	if (dof >= LEAST_RADIUS) blurs.push({ radius: dof, mode: 'source-over', alpha: 1, isLayer: true, tint });
	return blurs.some(b => b.radius < LEAST_RADIUS) ? [] : blurs;
}

const isNear = (a: Tint, b: Tint): boolean => Math.abs(a.alpha - b.alpha) * 255 < 1 && a.color.every((v, i) => Math.abs(v - b.color[i]) * a.alpha < 1);

/** Two canvases to come and go between while a level is made. One that is too short on a side is sized anew: grown on both, a wide layer and a tall one would leave them huge. */
const pong: (HTMLCanvasElement | null)[] = [null, null];
const bytesOf = (c: HTMLCanvasElement | null | undefined): number => c ? c.width * c.height * 4 : 0;
const letGo = (c: HTMLCanvasElement | null | undefined): void => { if (c) c.width = c.height = 0; };
export const pongBytes = (): number => bytesOf(pong[0]) + bytesOf(pong[1]);
export const releasePong = (): void => { pong.forEach(letGo); pong.fill(null); };

/** What the blurs of a picture of w × h take, in bytes, with what is still missing to make them. `k`: how much finer than the frame it is painted. */
export function softBytes(w: number, h: number, k: number, blurs: LayerBlur[]): number {
	const bytes = (l: number, s: number) => sideOf(w, l, s) * sideOf(h, l, s) * 4;
	let kept = 0, making = 0;
	for (const { radius } of blurs) {
		const { lo } = levelsFor(spreadAtRest(radius) * k * k), s = keptAt(lo);
		kept += bytes(lo, s) + bytes(lo + 1, keptAt(lo + 1)) + bytes(lo + 1, s);
		making = Math.max(making, bytes(lo + 1, 1) + bytes(lo + 1, 2));
	}
	return kept + Math.max(0, making - pongBytes());
}

function clean(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
	const ctx = canvas.getContext('2d');
	if (!ctx || ctx.isContextLost?.()) throw new Error('no context for a blur');
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalAlpha = 1;
	ctx.globalCompositeOperation = 'source-over';
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	return ctx;
}

/** The blurs of one picture. `make` gives a canvas, or null when there is no room for it. */
export class SoftLayer {
	/** Levels made and blurs mixed, of every layer (tools/core-check/blur.mjs). */
	static readonly stats = { levels: 0, mixes: 0 };
	private readonly levels = new Map<number, HTMLCanvasElement>();
	/** One for each effect. */
	private readonly mixes = new Map<boolean, Mix>();

	constructor(private readonly picture: HTMLCanvasElement, private readonly cut: Cut, private readonly make: MakeCanvas) {}

	bytes(): number {
		let sum = 0;
		this.levels.forEach(c => { sum += bytesOf(c); });
		this.mixes.forEach(m => { sum += bytesOf(m.canvas); });
		return sum;
	}

	release(): void {
		this.levels.forEach(letGo);
		this.mixes.forEach(m => letGo(m.canvas));
		this.levels.clear();
		this.mixes.clear();
	}

	/** Has the blur ready, mixed again only if the difference would be seen. False: no room for it. `k`: as in softBytes. */
	prepare({ radius, isLayer, tint }: LayerBlur, k: number): boolean {
		const wanted = spreadAtRest(radius) * k * k, sigma = Math.sqrt(wanted), old = this.mixes.get(isLayer);
		if (old && Math.abs(sigma - old.sigma) <= SEEN * old.sigma && isNear(tint, old.tint)) return true;
		const { lo, mix } = levelsFor(wanted), s = keptAt(lo), { width, height } = this.picture;
		const a = this.level(lo), b = a && this.level(lo + 1);
		if (!a || !b) return false;
		const w = sideOf(width, lo + 1, s), h = sideOf(height, lo + 1, s);
		let canvas: HTMLCanvasElement | null = old?.canvas ?? null;
		if (canvas?.width !== w || canvas.height !== h) {
			letGo(canvas);
			this.mixes.delete(isLayer);
			canvas = this.make(w, h);
			if (!canvas) return false;
		}
		const ctx = clean(canvas), corner = MARGIN * 2 ** (lo - s);
		ctx.globalAlpha = 1 - mix;
		ctx.drawImage(a, corner, corner);
		ctx.globalCompositeOperation = 'lighter';
		ctx.globalAlpha = mix;
		ctx.drawImage(b, 0, 0, b.width, b.height, 0, 0, w, h);
		if (tint.alpha > 0) {
			ctx.globalCompositeOperation = 'source-atop';
			ctx.globalAlpha = tint.alpha;
			ctx.fillStyle = `rgb(${tint.color.join()})`;
			ctx.fillRect(0, 0, w, h);
		}
		this.mixes.set(isLayer, { canvas, lo, sigma, tint });
		SoftLayer.stats.mixes++;
		// The first two levels are the ones that weigh: they stay only while a blur is made of them.
		for (const l of [1, 2]) if (this.levels.has(l) && ![...this.mixes.values()].some(m => l === m.lo || l === m.lo + 1)) { letGo(this.levels.get(l)); this.levels.delete(l); }
		return true;
	}

	/** Lays a blur already prepared. `ctx` maps the picture's own pixels onto the frame. */
	lay(ctx: CanvasRenderingContext2D, { mode, alpha, isLayer }: LayerBlur): void {
		const { canvas, lo } = this.mixes.get(isLayer)!, cell = 2 ** keptAt(lo), corner = MARGIN * 2 ** (lo + 1);
		ctx.globalCompositeOperation = mode;
		ctx.globalAlpha = alpha;
		ctx.drawImage(canvas, -corner, -corner, canvas.width * cell, canvas.height * cell);
	}

	private level(l: number): HTMLCanvasElement | null {
		const known = this.levels.get(l);
		if (known) return known;
		const { width, height } = this.picture, s = keptAt(l), size = (at: number) => [sideOf(width, l, at), sideOf(height, l, at)] as const;
		const kept = this.make(...size(s));
		if (!kept) return null;
		// Down to l by halves, and up again by doubles to where it is kept.
		const steps = [...Array.from({ length: l }, (_, i) => i + 1), ...Array.from({ length: l - s }, (_, i) => l - 1 - i)];
		let from: HTMLCanvasElement | null = null, sw = 0, sh = 0;
		steps.forEach((at, i) => {
			const [w, h] = size(at), to = i === steps.length - 1 ? kept : pong[i % 2] ??= Object.assign(document.createElement('canvas'), { width: 0, height: 0 });
			if (to.width < w || to.height < h) { to.width = w; to.height = h; }
			if (to.width < w || to.height < h) throw new Error(`no canvas of ${w} × ${h}`);
			const ctx = clean(to);
			if (from) ctx.drawImage(from, 0, 0, sw, sh, 0, 0, w, h);
			else this.halve(ctx, MARGIN * 2 ** l, w * 2, h * 2);
			from = to; sw = w; sh = h;
		});
		this.levels.set(l, kept);
		SoftLayer.stats.levels++;
		return kept;
	}

	/** The picture at half its size, `m` px in from the corner of w × h; where it was cut, its edge goes on to the end, or the blur would fade there. */
	private halve(ctx: CanvasRenderingContext2D, m: number, w: number, h: number): void {
		const { width, height } = this.picture, { left, top, right, bottom } = this.cut;
		// From, length, to, length: before, after (one px under the picture: its last one may be half a cell) and the picture itself.
		const along = (side: number, before: boolean, after: boolean, end: number) =>
			[...before ? [[0, 1, 0, m]] : [], ...after ? [[side - 1, 1, m + side - 1, end - m - side + 1]] : [], [0, side, m, side]];
		ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
		for (const [sx, sw, x, dw] of along(width, left, right, w)) for (const [sy, sh, y, dh] of along(height, top, bottom, h)) ctx.drawImage(this.picture, sx, sy, sw, sh, x, y, dw, dh);
	}
}
