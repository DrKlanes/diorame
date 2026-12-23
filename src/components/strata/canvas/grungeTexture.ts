// The Grunge texture: 13 MB that nobody pays for until the effect is on. One store for whoever needs to know how the
// download is going: the canvas (hooks/useGrungeTexture.ts), and the exports, which must not leave without it.
import grungeTexture from '../../../assets/texture-grunge.png';
import type { AppState } from '../../../types/strataTypes';

export type GrungeStatus = 'idle' | 'loading' | 'ready' | 'failed';

let status: GrungeStatus = 'idle';
let image: HTMLImageElement | null = null;
let cancelWait: (() => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => [...listeners].forEach(cb => cb());
const setStatus = (next: GrungeStatus) => { status = next; emit(); };

export const getGrungeStatus = (): GrungeStatus => status;
export const getGrungeImage = (): HTMLImageElement | null => image;

export function subscribeGrunge(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

/** Starts the download, or starts it again after a failure. */
export function requestGrunge(): void {
	if (status === 'loading' || status === 'ready') return;
	setStatus('loading');
	const img = new Image();
	img.crossOrigin = 'Anonymous';
	img.onload = () => { image = img; setStatus('ready'); };
	img.onerror = () => setStatus('failed');
	img.src = grungeTexture;
}

/** Is the effect part of what CINEMA shows? The rule of framePost.ts. */
export const showsGrunge = (s: Pick<AppState, 'mode' | 'fxMasterEnabled' | 'postProcessingEnabled'>): boolean =>
	s.mode === 'cinematic' && s.fxMasterEnabled && s.postProcessingEnabled.grunge;

export const isExportWaitingForGrunge = (): boolean => cancelWait !== null;

/** The user's «Cancelar» in the progress modal. */
export const cancelGrungeWait = (): void => cancelWait?.();

/**
 * Runs `go` when an export of `state` can carry its grunge: at once, inside this call, when there is none or the texture
 * is here; otherwise when it arrives. `onMissing`: it could not be downloaded, and nothing is exported.
 * @returns forget this wait without running anything (whoever asked is gone)
 */
export function whenGrungeReady(state: Parameters<typeof showsGrunge>[0], go: () => void, onCancel: () => void, onMissing: () => void): () => void {
	if (!showsGrunge(state) || status === 'ready') { go(); return () => {}; }
	let frame = 0;
	const end = () => {
		if (cancelWait !== cancel) return;
		cancelWait = null;
		cancelAnimationFrame(frame);
		off();
		emit();
	};
	const cancel = () => { end(); onCancel(); };
	const off = subscribeGrunge(() => {
		if (cancelWait !== cancel) return;
		if (status === 'failed') { end(); onMissing(); }
		// Two frames: the exports that copy the live canvas need it painted with the texture.
		if (status === 'ready' && !frame) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { end(); go(); }); });
	});
	cancelWait?.(); // one export at a time
	cancelWait = cancel;
	requestGrunge();
	emit();
	return end;
}
