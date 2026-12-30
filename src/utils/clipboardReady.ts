import type { Copied } from './layerClipboard';
import { isDrawingHeld } from './heldDrawing';
import { isViewerOpen } from './viewerOpen';
import type { AppState } from '../types/strataTypes';

/** Copying and pasting layers: in DRAW, with the canvas in sight and nobody in the middle of something. */
export function clipboardReady(s: AppState): boolean {
	return s.mode === 'drawing' && !s.isDrawing && !s.isExporting && !s.textSession.isActive && !s.isWelcomeModalOpen
		&& !(s.isAnimationMode && s.isAnimationPlaying) && !isViewerOpen() && !isDrawingHeld() && !document.querySelector('[aria-modal="true"]');
}

/** A slow copy takes a while to reach the clipboard: what is pasted meanwhile is what is being copied, not what was there before. */
let underWay: Promise<Copied | null> | null = null;
export const copyUnderWay = () => underWay;
export function setCopyUnderWay(copy: Promise<Copied | null>): void {
	underWay = copy;
	void copy.finally(() => { underWay = null; });
}
