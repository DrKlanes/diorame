// «Redes» (v3.31.73): what Instagram and other networks take without recompressing twice. The framing is never touched: the
// size follows the aspect of what is on screen (the Formato frame or the view), and an aspect a network would crop only gets
// a notice. Reference limits (Meta, ig-user/media, 21 Dec 2026): video 23–60 fps, 1920 columns, 25 Mbit/s, 300 MB; image
// JPEG, 1440 columns, 8 MB.

type Size = { width: number; height: number };

const VIDEO_SHORT = 1080;
const VIDEO_LONG = 1920;
const IMAGE_WIDTH = 1440;
const IMAGE_HEIGHT = 2560;
const IMAGE_MAX_BYTES = 8_000_000;

// The canvas of a frame is whole CSS pixels, so its aspect is off by up to half a pixel: 9:16 would give 1078 × 1920.
const USUAL: readonly (readonly [number, number])[] = [[1080, 1920], [1080, 1440], [1080, 1350], [1080, 1080], [1350, 1080], [1440, 1080], [1920, 1080]];

/** The usual size (× k) within 3 px of this one, or this one. */
const snap = (s: Size, k: number): Size => {
	const near = USUAL.find(([a, b]) => Math.abs(a * k - s.width) <= 3 && Math.abs(b * k - s.height) <= 3);
	return near ? { width: Math.round(near[0] * k), height: Math.round(near[1] * k) } : s;
};

/** Video: 1080 px on the short side, the long one up to 1920, even sides, the aspect of w × h. */
export function socialVideoSize(w: number, h: number): Size {
	const k = Math.min(VIDEO_SHORT / Math.min(w, h), VIDEO_LONG / Math.max(w, h));
	const even = (v: number) => Math.max(2, 2 * Math.round(v / 2));
	const s = { width: even(w * k), height: even(h * k) };
	return snap(s, 1);
}

/** Pixel-art video: the whole factor whose short side is nearest 1080 with the long one up to 1920 (×1 when none is). */
export function socialVideoFactor(w: number, h: number): number {
	const off = (k: number) => Math.abs(Math.log(k * Math.min(w, h) / VIDEO_SHORT));
	let best = 1;
	for (let k = 2; k * Math.max(w, h) <= VIDEO_LONG; k++) if (off(k) < off(best)) best = k;
	return best;
}

/**
 * Image: 1440 px of width (2560 of height at most) with the aspect of w × h, and the scale to render at. With pixel art, the
 * largest whole scale under that. Render (width + 0.5) / scale × (height + 0.5) / scale, the recipe of formatSnapshot.ts:
 * the raster, truncated by the canvas, is then exactly width × height.
 */
export function socialImage(w: number, h: number, pixelArt: boolean): Size & { scale: number } {
	const k = Math.min(IMAGE_WIDTH / w, IMAGE_HEIGHT / h);
	if (pixelArt) {
		const whole = Math.max(1, Math.floor(k));
		return { width: Math.floor(w * whole), height: Math.floor(h * whole), scale: whole };
	}
	const s = snap({ width: Math.round(w * k), height: Math.round(h * k) }, IMAGE_WIDTH / VIDEO_SHORT);
	return { ...s, scale: s.width / w };
}

/** Whether Instagram shows this aspect whole: 9:16 to 1.91:1 in video, 3:4 to 1.91:1 for a photo in the feed (1 % of slack). */
export function fitsInstagram(w: number, h: number, kind: 'video' | 'image'): boolean {
	const a = w / h;
	return a >= (kind === 'video' ? 9 / 16 : 3 / 4) * 0.99 && a <= 1.91 * 1.01;
}

/** The JPEG at high quality, lowered only while it is over the 8 MB limit. */
export async function socialJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
	let blob: Blob | null = null;
	for (const quality of [0.95, 0.9, 0.8, 0.7]) {
		blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
		if (!blob || blob.size <= IMAGE_MAX_BYTES) break;
	}
	return blob;
}
