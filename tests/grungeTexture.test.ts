// The Grunge texture (canvas/grungeTexture.ts): downloaded once and on demand, tried again after a failure, and waited for by
// the exports that show it. The notices and the retry by itself: e2e/grunge.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type * as GrungeTexture from '../src/components/strata/canvas/grungeTexture';

class StandInImage {
	static made: StandInImage[] = [];
	onload = () => {};
	onerror = () => {};
	src = '';
	crossOrigin = '';
	constructor() { StandInImage.made.push(this); }
}
const downloads = () => StandInImage.made.length;
const lastDownload = () => StandInImage.made[StandInImage.made.length - 1];

type Shown = Parameters<typeof GrungeTexture.showsGrunge>[0];
const scene = (over: { mode?: string; fx?: boolean; grunge?: boolean } = {}) => ({
	mode: over.mode ?? 'cinematic', fxMasterEnabled: over.fx ?? true, postProcessingEnabled: { grunge: over.grunge ?? true },
}) as unknown as Shown;

let grunge: typeof GrungeTexture;
let go: ReturnType<typeof vi.fn<() => void>>, onCancel: typeof go, onMissing: typeof go;
beforeEach(async () => {
	vi.useFakeTimers();
	vi.stubGlobal('Image', StandInImage);
	vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 16));
	vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
	StandInImage.made = [];
	vi.resetModules();
	grunge = await import('../src/components/strata/canvas/grungeTexture');
	go = vi.fn<() => void>(); onCancel = vi.fn<() => void>(); onMissing = vi.fn<() => void>();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const exportOf = (state: Shown) => grunge.whenGrungeReady(state, go, onCancel, onMissing);

describe('grunge texture', () => {
	it('is downloaded once, and again only after a failure', () => {
		grunge.requestGrunge();
		grunge.requestGrunge();
		expect(downloads()).toBe(1);
		lastDownload().onerror();
		expect(grunge.getGrungeStatus()).toBe('failed');
		grunge.requestGrunge();
		expect(downloads()).toBe(2);
		lastDownload().onload();
		grunge.requestGrunge();
		expect(downloads()).toBe(2);
		expect(grunge.getGrungeImage()).toBe(lastDownload());
	});

	it('an export that does not show it runs inside the call and downloads nothing', () => {
		for (const over of [{ mode: 'drawing' }, { fx: false }, { grunge: false }]) exportOf(scene(over));
		expect(go).toHaveBeenCalledTimes(3);
		expect(downloads()).toBe(0);
	});

	it('an export that shows it waits for the download, and for the live canvas to paint it', () => {
		exportOf(scene());
		expect(grunge.isExportWaitingForGrunge()).toBe(true);
		lastDownload().onload();
		expect(go).not.toHaveBeenCalled();
		vi.runAllTimers();
		expect(go).toHaveBeenCalledTimes(1);
		expect(grunge.isExportWaitingForGrunge()).toBe(false);
		exportOf(scene());
		expect(go).toHaveBeenCalledTimes(2);
	});

	it('nothing is exported when the texture does not arrive', () => {
		exportOf(scene());
		lastDownload().onerror();
		expect(onMissing).toHaveBeenCalledTimes(1);
		expect(grunge.isExportWaitingForGrunge()).toBe(false);
		grunge.requestGrunge();
		lastDownload().onload();
		vi.runAllTimers();
		expect(go).not.toHaveBeenCalled();
	});

	it('cancelled or abandoned, it does not run later', () => {
		exportOf(scene());
		grunge.cancelGrungeWait();
		expect(onCancel).toHaveBeenCalledTimes(1);
		const abandon = exportOf(scene());
		lastDownload().onload();
		abandon();
		vi.runAllTimers();
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(go).not.toHaveBeenCalled();
	});
});
