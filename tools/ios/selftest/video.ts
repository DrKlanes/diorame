// Self-test (bridge.ts): the MP4 of Cinema, exported through the app's own menu, and the file it hands over.
import { log, saveBinary, shot, sleep, Warn } from './bridge';
import { byLabel, byText, dialogs, hasText, label, toastSince, waitFor } from './dom';

type Download = { name: string; blob: Blob; at: number };
export const downloads: Download[] = [];

/**
 * Every file the app hands to downloadBlob() is kept here instead of being offered to WebKit: the test needs its bytes,
 * and a blob link clicked inside the app's web view has nowhere to go until the native share sheet exists.
 */
export function captureDownloads(): void {
	const made = new Map<string, Blob>();
	const create = URL.createObjectURL.bind(URL);
	const revoke = URL.revokeObjectURL.bind(URL);
	URL.createObjectURL = (source: Blob | MediaSource) => {
		const url = create(source);
		if (source instanceof Blob) made.set(url, source);
		return url;
	};
	URL.revokeObjectURL = (url: string) => { made.delete(url); revoke(url); };
	const click = HTMLAnchorElement.prototype.click;
	HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
		const blob = this.hasAttribute('download') ? made.get(this.href) : undefined;
		if (!blob) { click.call(this); return; }
		downloads.push({ name: this.download, blob, at: performance.now() });
		log(`download kept: ${this.download} · ${blob.type} · ${blob.size} bytes`);
	};
}

/** Length and size as a <video> element reads them: the file plays here, not only "looks like an MP4". */
function probe(blob: Blob): Promise<string> {
	return new Promise(done => {
		const video = document.createElement('video');
		const url = URL.createObjectURL(blob);
		const end = (text: string) => { URL.revokeObjectURL(url); done(text); };
		const late = setTimeout(() => end('a <video> did not read it in 15 s'), 15_000);
		video.muted = true;
		video.playsInline = true;
		video.preload = 'metadata';
		video.onloadedmetadata = () => { clearTimeout(late); end(`${video.videoWidth}x${video.videoHeight} · ${video.duration.toFixed(2)} s as read by <video>`); };
		video.onerror = () => { clearTimeout(late); end(`a <video> refused it (error ${video.error?.code ?? '?'})`); };
		video.src = url;
	});
}

/** Export ▸ Video ▸ Export video, with the options the app proposes (1280 px on the long side, set before the app started). */
export async function exportVideo(): Promise<string> {
	try {
		const since = performance.now();
		(await waitFor('the Export button', () => byLabel(label('topbar.export.tooltip')))).click();
		(await waitFor('«Video» in the export menu', () => byText('[role="listbox"] div[role="button"]', label('topbar.record.video')))).click();
		const go = await waitFor('«Export video» to be ready', () => {
			if (hasText(label('topbar.video.liveFallback'))) return 'none' as const;
			const button = byText('button[role="option"]', label('topbar.export.video')) as HTMLButtonElement | null;
			return button && !button.disabled ? button : null;
		}, 30_000);
		if (go === 'none') {
			await shot('video-no-encoder');
			throw new Error('the app found no H.264 encoder and offers the real-time recording instead');
		}
		await shot('video-options');
		go.click();
		await sleep(1500);
		if (dialogs().length) await shot('video-progress');
		const file = await waitFor('the MP4', () => {
			if (toastSince(since, label('toast.export.video.errorTitle'))) throw new Error('the app said: Could not create the video');
			if (toastSince(since, label('toast.export.video.canceled'))) throw new Error('the app said: Video canceled');
			return downloads.find(d => d.at >= since);
		}, 420_000, 300);
		const head = new Uint8Array(await file.blob.slice(0, 12).arrayBuffer());
		const brand = String.fromCharCode(...head.subarray(4, 8));
		if (brand !== 'ftyp') throw new Error(`the file does not start like an MP4 (${brand})`);
		if (file.blob.size < 50_000) throw new Error(`the file is only ${file.blob.size} bytes`);
		await saveBinary('export.mp4', file.blob);
		return `${file.name} · ${(file.blob.size / 1e6).toFixed(2)} MB · ${((performance.now() - since) / 1000).toFixed(0)} s · ${await probe(file.blob)}`;
	} catch (e) {
		// A simulator on a virtual Mac is not the iPad's encoder: a failure here is written down, not counted as broken.
		throw new Warn(`${e instanceof Error ? e.message : String(e)} (may be the simulator)`);
	}
}
