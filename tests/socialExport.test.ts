import { describe, expect, it } from 'vitest';
import { fitsInstagram, socialImage, socialVideoFactor, socialVideoSize } from '../src/utils/socialExport';
import { SOCIAL_BITRATE, pixelVideoSize, videoRate } from '../src/components/strata/canvas/cinemaVideo';

// «Redes» (v3.31.73): the size follows the framing on screen, never the other way round.
describe('«Redes» · video', () => {
	it('1080 px on the short side, the long one up to 1920', () => {
		expect(socialVideoSize(720, 900)).toEqual({ width: 1080, height: 1350 });
		expect(socialVideoSize(506, 900)).toEqual({ width: 1080, height: 1920 });
		expect(socialVideoSize(900, 900)).toEqual({ width: 1080, height: 1080 });
		expect(socialVideoSize(1067, 600)).toEqual({ width: 1920, height: 1080 });
	});
	it('keeps the aspect of any other framing, to within the even sides', () => {
		for (const [w, h] of [[1366, 1024], [636, 900], [1920, 940], [300, 1000], [1000, 300]]) {
			const s = socialVideoSize(w, h);
			expect(s.width % 2 + s.height % 2).toBe(0);
			expect(Math.max(s.width, s.height)).toBeLessThanOrEqual(1920);
			expect(Math.min(s.width, s.height)).toBeLessThanOrEqual(1080);
			expect(Math.abs(s.width / s.height / (w / h) - 1)).toBeLessThan(0.006);
		}
	});
	it('pixel art: a whole factor, the nearest to 1080 px', () => {
		expect(socialVideoFactor(560, 700)).toBe(2);
		expect(socialVideoFactor(851, 1064)).toBe(1);
		expect(socialVideoFactor(360, 640)).toBe(3);
		expect(socialVideoFactor(2560, 1300)).toBe(1);
		const s = pixelVideoSize(506, 900, socialVideoFactor(506, 900));
		expect(s).toEqual({ width: 1012, height: 1800 });
	});
	it('the same bitrate for every size and rate, under the 25 Mbit/s of Meta; the other two qualities as they were', () => {
		for (const fps of [30, 60]) for (const touch of [false, true])
			expect(videoRate('social', 1080, 1920, fps, touch).bitrate).toBe(SOCIAL_BITRATE);
		expect(SOCIAL_BITRATE).toBeLessThan(25e6);
		expect(videoRate('standard', 1080, 1920, 60, false)).toEqual({ bitrate: 37324800 });
		expect(videoRate('max', 1080, 1920, 60, false)).toEqual({ bitrate: 120e6, quantizer: 18, constant: true });
	});
});

describe('«Redes» · image', () => {
	it('1440 px wide, 2560 high at most', () => {
		expect(socialImage(720, 900, false)).toEqual({ width: 1440, height: 1800, scale: 2 });
		expect(socialImage(506, 900, false)).toMatchObject({ width: 1440, height: 2560 });
		expect(socialImage(1067, 600, false)).toMatchObject({ width: 1440, height: 810 });
		expect(socialImage(1366, 1024, false)).toMatchObject({ width: 1440, height: 1079 });
		expect(socialImage(300, 1000, false)).toMatchObject({ width: 768, height: 2560 });
	});
	it('pixel art: the largest whole scale under it, never below 1', () => {
		expect(socialImage(560, 700, true)).toEqual({ width: 1120, height: 1400, scale: 2 });
		expect(socialImage(2560, 1300, true)).toEqual({ width: 2560, height: 1300, scale: 1 });
	});
});

describe('the Instagram notice', () => {
	it('video from 9:16, photos from 3:4, both to 1.91:1, with the rounding of the frame', () => {
		expect(fitsInstagram(506, 900, 'video')).toBe(true);
		expect(fitsInstagram(506, 900, 'image')).toBe(false);
		expect(fitsInstagram(675, 901, 'image')).toBe(true);
		expect(fitsInstagram(720, 900, 'image')).toBe(true);
		expect(fitsInstagram(1920, 940, 'video')).toBe(false);
		expect(fitsInstagram(400, 900, 'video')).toBe(false);
	});
});
