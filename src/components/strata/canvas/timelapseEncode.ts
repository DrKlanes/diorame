// Timelapse video encoding (v3.25.17): WebCodecs H.264 through Mediabunny's MP4 muxer. Mediabunny is imported on
// demand (its own chunk), never at app start. No H.264 encoder → no timelapse (no VP9/WebM fallback in v1).

// Default rate (v3.25.20): 15 fps, Diorame's stepped look; 30 is the other choice (TIMELAPSE_RATES).
export const TIMELAPSE_FPS = 15;

// H.264 levels ≥ 4.0 (byte of the codec string, max macroblocks per frame, max macroblocks per second, max bitrate of the
// High profile in bit/s: MaxBR × 1.25, spec table A-1 — v3.30.10, «Calidad: Máxima» asks more than level 4.0's 25 Mbit/s).
const LEVELS: readonly [string, number, number, number][] = [
	['28', 8192, 245760, 25e6],    // 4.0 — 1920 × 1080 at 30 fps
	['2a', 8704, 522240, 62.5e6],  // 4.2
	['32', 22080, 589824, 168.75e6], // 5.0 — 1920 × 1920 at 30 fps
	['33', 36864, 983040, 300e6],  // 5.1
	['34', 36864, 2073600, 300e6], // 5.2 (v3.29.24) — the same frame cap, twice the rate: ~3540 × 2656 at 30 fps, 4K at 60 fps
];

/** Codec strings to try, High then Main profile, at the lowest level (≥ 4.0) that holds this size, rate and bitrate. */
export function avcCandidates(width: number, height: number, fps: number, bitrate = 0): string[] {
	const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
	const level = LEVELS.find(([, frame, rate, br]) => mbs <= frame && mbs * fps <= rate && bitrate <= br);
	if (!level) return [];
	return [`avc1.6400${level[0]}`, `avc1.4d00${level[0]}`];
}

/** The first H.264 codec string this browser encodes at this size (and bitrate), or null (no WebCodecs, no H.264, too big). */
export async function timelapseCodec(width: number, height: number, fps = TIMELAPSE_FPS, bitrate = 8_000_000): Promise<string | null> {
	if (typeof VideoEncoder === 'undefined' || width % 2 || height % 2) return null;
	for (const codec of avcCandidates(width, height, fps, bitrate)) {
		try {
			const { supported } = await VideoEncoder.isConfigSupported({ codec, width, height, framerate: fps, bitrate });
			if (supported) return codec;
		} catch (_) { /* malformed for this browser: try the next */ }
	}
	return null;
}

export type Mp4Writer = {
	/** Encodes the canvas as it is now as frame `index`; resolves when the encoder accepts more (backpressure). */
	add: (index: number) => Promise<void>;
	finish: () => Promise<Blob>;
	cancel: () => Promise<void>;
};

/**
 * Rate control of an explicit-quality writer (CINEMA video). `quantizer` (H.264 QP, lower = better): constant quality where
 * the encoder offers it, with `bitrate` as the fallback; `constant`: the fallback bitrate is held, not undershot (v3.30.10:
 * Chrome's variable mode wrote 1.7 Mbit/s for the 12 requested on a pixel-art clip).
 */
export type Mp4Rate = { bitrate: number; quantizer?: number; constant?: boolean };

/** An MP4 (H.264, fast start) fed from `canvas`, one constant-rate frame per `add`. */
export async function createMp4Writer(canvas: HTMLCanvasElement, codec: string, fps = TIMELAPSE_FPS, rate?: Mp4Rate): Promise<Mp4Writer> {
	// Destructured right on the import(): that is what lets Rollup tree-shake the dynamic chunk to the MP4 muxer.
	const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH, Quality } = await import('mediabunny');
	const target = new BufferTarget();
	const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
	const source = new CanvasSource(canvas, {
		codec: 'avc',
		fullCodecString: codec,
		// CINEMA video (v3.29.9): an explicit bitrate. Its riso grain changes every frame: quality-driven encoding (measured with
		// QUALITY_VERY_HIGH, Chrome) wrote 47 MB for 5 s at 1280 × 960 — 30 s of iPad video would not fit in its memory. The timelapse stays as it was.
		quality: rate ? new Quality({ bitrate: rate.bitrate, quantizer: rate.quantizer, bitrateMode: rate.constant ? 'constant' : 'variable' }) : QUALITY_HIGH,
		latencyMode: 'quality',
	});
	output.addVideoTrack(source, { frameRate: fps });
	await output.start();
	return {
		add: index => source.add(index / fps, 1 / fps),
		finish: async () => {
			source.close();
			await output.finalize();
			return new Blob([target.buffer!], { type: 'video/mp4' });
		},
		cancel: async () => {
			if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel();
		},
	};
}
