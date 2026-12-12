import { describe, expect, it } from 'vitest';
import { largestVideoLong, pixelVideoSize, videoOrbit, videoRate, videoSize } from '../src/components/strata/canvas/cinemaVideo';
import { avcCandidates } from '../src/components/strata/canvas/timelapseEncode';

// v3.29.24: «Máx.» in the CINEMA video sizes. H.264 caps a frame at 36 864 macroblocks (~9.4 Mpx).
const h264 = async (w: number, h: number) => Math.ceil(w / 16) * Math.ceil(h / 16) <= 36864;

describe('largestVideoLong', () => {
	it('a 3840 frame with the 3840 × 2716 aspect does not fit; the largest that does is just under it', async () => {
		expect(await h264(3840, 2716)).toBe(false);
		const l = await largestVideoLong(3840, 2716, 1920, 3840, h264);
		expect(l).not.toBeNull();
		const s = videoSize(3840, 2716, l!);
		expect(await h264(s.width, s.height)).toBe(true);
		const t = videoSize(3840, 2716, l! + 2);
		expect(await h264(t.width, t.height)).toBe(false);
		expect(l!).toBeGreaterThan(3600);
	});
	it('16:9 fits whole at 3840', async () => {
		expect(await largestVideoLong(1920, 1080, 1920, 3840, h264)).toBe(3840 - 2);
	});
	it('null when not even the lower bound encodes', async () => {
		expect(await largestVideoLong(1000, 1000, 1920, 3840, async () => false)).toBeNull();
	});
	it('sides are always even', async () => {
		const l = await largestVideoLong(1000, 1250, 1280, 3840, h264);
		const s = videoSize(1000, 1250, l!);
		expect(s.width % 2 + s.height % 2).toBe(0);
	});
});

// v3.30.7: the Órbita video is the camera on screen. «Desde el inicio» used to reset it to the default pose.
describe('videoOrbit', () => {
	it('keeps the user pose and pan, settled on its target', () => {
		const live = { azimuth: 0.1, elevation: 0.05, targetAzimuth: 0.4, targetElevation: -0.3, panOffsetX: 120, panOffsetY: -80 };
		expect(videoOrbit(live)).toEqual({ azimuth: 0.4, elevation: -0.3, targetAzimuth: 0.4, targetElevation: -0.3, panOffsetX: 120, panOffsetY: -80 });
		expect(live.azimuth).toBe(0.1);
	});
});

// v3.30.10: pixel art is the view × k, whole; «Calidad: Máxima» asks for constant quality and a level that holds its bitrate.
describe('pixel-art sizes and «Calidad»', () => {
	it('the view × k, each side cut to even', () => {
		expect(pixelVideoSize(851, 1065, 2)).toEqual({ width: 1702, height: 2130 });
		expect(pixelVideoSize(851, 1065, 1)).toEqual({ width: 850, height: 1064 });
		expect(pixelVideoSize(851, 1065, 3)).toEqual({ width: 2552, height: 3194 });
	});
	it('Estándar keeps the bitrate of before; Máxima is QP 18 on desktop, a held bitrate on touch', () => {
		expect(videoRate('standard', 1024, 1280, 30, false)).toEqual({ bitrate: Math.round(1024 * 1280 * 30 * 0.3) });
		expect(videoRate('max', 1024, 1280, 30, false)).toEqual({ bitrate: Math.round(1024 * 1280 * 30 * 1.2), quantizer: 18, constant: true });
		expect(videoRate('max', 1920, 2400, 30, true)).toEqual({ bitrate: 40e6, constant: true });
	});
	it('a bitrate above level 4.0 (25 Mbit/s) moves the codec string up a level', () => {
		expect(avcCandidates(1024, 1280, 30)[0]).toBe('avc1.640028');
		expect(avcCandidates(1024, 1280, 30, 47e6)[0]).toBe('avc1.64002a');
	});
});
