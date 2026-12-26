// Timelapse video encoding: WebCodecs H.264 through Mediabunny's MP4 muxer. Mediabunny is imported on
// demand (its own chunk), never at app start. No H.264 encoder → no timelapse (no VP9/WebM fallback in v1).

// Default rate: 15 fps, Diorame's stepped look; 30 is the other choice (TIMELAPSE_RATES).
export const TIMELAPSE_FPS = 15;

// H.264 levels ≥ 4.0 (byte of the codec string, max macroblocks per frame, max macroblocks per second, max bitrate of the
// High profile in bit/s: MaxBR × 1.25, spec table A-1 — «Calidad: Máxima» asks more than level 4.0's 25 Mbit/s).
const LEVELS: readonly [string, number, number, number][] = [
	['28', 8192, 245760, 25e6],    // 4.0 — 1920 × 1080 at 30 fps
	['2a', 8704, 522240, 62.5e6],  // 4.2
	['32', 22080, 589824, 168.75e6], // 5.0 — 1920 × 1920 at 30 fps
	['33', 36864, 983040, 300e6],  // 5.1
	['34', 36864, 2073600, 300e6], // 5.2 — the same frame cap, twice the rate: ~3540 × 2656 at 30 fps, 4K at 60 fps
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
 * the encoder offers it, with `bitrate` as the fallback; `constant`: the fallback bitrate is held, not undershot (Chrome's
 * variable mode wrote 1.7 Mbit/s for the 12 requested on a pixel-art clip).
 */
export type Mp4Rate = { bitrate: number; quantizer?: number; constant?: boolean };

/** Two seconds: past the first ones, where the rate control starts low, and up to the next key frame. */
const WARM_UP_SECONDS = 2;

/**
 * An MP4 (H.264, fast start) fed from `canvas`, one constant-rate frame per `add`.
 * `warm`: the encoder is first given its first frame over and over, and what it makes of it is thrown away. At a target
 * bitrate Chrome's encoder smears the first ~15 frames (no paper texture), which in a loop would show on every turn.
 */
export async function createMp4Writer(canvas: HTMLCanvasElement, codec: string, fps = TIMELAPSE_FPS, rate?: Mp4Rate, warm = false): Promise<Mp4Writer> {
	// Destructured right on the import(): that is what lets Rollup tree-shake the dynamic chunk to the MP4 muxer.
	const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, EncodedVideoPacketSource, NullTarget, QUALITY_HIGH, Quality } = await import('mediabunny');
	const target = new BufferTarget();
	const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
	// Warm: the encoder writes to an output that keeps nothing, and its packets go on to the MP4 from frame 0.
	const lead = warm ? Math.round(WARM_UP_SECONDS * fps) : 0;
	const encoding = warm ? new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new NullTarget() }) : output;
	const packets = warm ? new EncodedVideoPacketSource('avc') : null;
	let sent: Promise<void> = Promise.resolve();
	let described: EncodedVideoChunkMetadata | undefined;
	const source = new CanvasSource(canvas, {
		codec: 'avc',
		fullCodecString: codec,
		// CINEMA video: an explicit bitrate. Its riso grain changes every frame: quality-driven encoding (measured with
		// QUALITY_VERY_HIGH, Chrome) wrote 47 MB for 5 s at 1280 × 960 — 30 s of iPad video would not fit in its memory. The timelapse stays as it was.
		quality: rate ? new Quality({ bitrate: rate.bitrate, quantizer: rate.quantizer, bitrateMode: rate.constant ? 'constant' : 'variable' }) : QUALITY_HIGH,
		latencyMode: 'quality',
		onEncodedPacket: packets ? (packet, meta) => {
			if (meta?.decoderConfig) described = meta;
			const index = Math.round(packet.timestamp * fps) - lead;
			if (index < 0) return;
			sent = sent.then(() => packets.add(packet.clone({ timestamp: index / fps, duration: 1 / fps }), described));
			sent.catch(() => {}); // `add` and `finish` throw it
		} : undefined,
	});
	const cancel = async () => {
		for (const o of new Set([encoding, output])) if (o.state !== 'finalized' && o.state !== 'canceled') await o.cancel();
	};
	encoding.addVideoTrack(source, { frameRate: fps });
	await encoding.start();
	if (packets) {
		output.addVideoTrack(packets, { frameRate: fps });
		await output.start();
		try {
			for (let i = 0; i < lead; i++) await source.add(i / fps, 1 / fps);
		} catch (e) {
			await cancel().catch(() => {});
			throw e;
		}
	}
	return {
		add: async index => {
			await source.add((index + lead) / fps, 1 / fps, index === 0 && warm ? { keyFrame: true } : undefined);
			await sent;
		},
		finish: async () => {
			source.close();
			if (packets) {
				await encoding.finalize();
				await sent;
				packets.close();
			}
			await output.finalize();
			return new Blob([target.buffer!], { type: 'video/mp4' });
		},
		cancel,
	};
}
