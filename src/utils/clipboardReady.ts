import { isViewerOpen } from './viewerOpen';
import type { AppState } from '../types/strataTypes';

/** Copying and pasting layers: in DRAW, with the canvas in sight and nobody in the middle of something. */
export function clipboardReady(s: AppState): boolean {
	return s.mode === 'drawing' && !s.isDrawing && !s.isExporting && !s.textSession.isActive && !s.isWelcomeModalOpen
		&& !(s.isAnimationMode && s.isAnimationPlaying) && !isViewerOpen() && !document.querySelector('[aria-modal="true"]');
}
