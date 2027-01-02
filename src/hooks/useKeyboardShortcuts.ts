import { askAboutPendingWork, discardPendingWork, getPendingQuestion } from '../utils/pendingWork';
import { useEffect } from 'react';
import { isDrawingHeld } from '../utils/heldDrawing';
import { isViewerOpen } from '../utils/viewerOpen';
import { useStrata } from '../components/strata/StrataContext';
import { shouldIgnoreGlobalKey, historyShortcut } from '../utils/keyboardShortcuts';
import { NEW_INTERFACE } from '../utils/newInterface';
import { canTurnPaper } from '../utils/turnPaper';
import { canOverwriteFiles } from '../utils/projectFile';
import { useCopyLayer } from './useCopyLayer';
import { useMergeLayerDown } from './useMergeLayerDown';
import { setGalleryOpen } from './useGalleryOpen';
import { canUndo, canRedo } from '../state/history';

interface KeyboardShortcutsDeps {
	handleExportRequest: (format: 'svg' | 'svgz') => void;
	handleSaveProject: () => void;
	handleSaveProjectAs?: () => void;
}

export function useKeyboardShortcuts({ handleExportRequest, handleSaveProject, handleSaveProjectAs }: KeyboardShortcutsDeps): void {
	const { state, dispatch, getState } = useStrata();
	const { mergeDown } = useMergeLayerDown();
	const copyLayer = useCopyLayer();

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			// The diorama viewer covers the editor and its canvas is paused: no shortcut acts on a drawing nobody sees.
			if (isViewerOpen()) return;
			// Open = the gallery panel, in DRAW and CINEMA. BEFORE the focus guard: in a text field (the project
			// name, the gallery's search) the browser's own Open dialog would come up instead. A text session keeps the key,
			// but the browser's dialog is still kept away.
			if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'o') {
				e.preventDefault();
				if (!state.textSession.isActive && !state.isExporting) setGalleryOpen(true);
				return;
			}
			// Focus / text-session / animation guards. Shared with the Space pan handler
			// in StrataCanvas so the two window listeners cannot drift apart.
			if (shouldIgnoreGlobalKey(e, {
				textSessionActive: state.textSession.isActive,
				// P stays live while playing: it is the keyboard's pause.
				animationBlocking: state.isAnimationMode && state.isAnimationPlaying && state.mode === 'drawing' && e.key.toLowerCase() !== 'p',
			})) return;

			const cmd = e.metaKey || e.ctrlKey;
			const shift = e.shiftKey;

			// === EVERY MODE ===
			if (cmd && e.key.toLowerCase() === 'e' && !shift) {
				e.preventDefault();
				handleExportRequest('svg');
				return;
			}
			if (cmd && shift && e.key.toLowerCase() === 'e') {
				e.preventDefault();
				handleExportRequest('svgz');
				return;
			}
			if (shift && e.key.toLowerCase() === 'd') {
				e.preventDefault();
				if (!NEW_INTERFACE || canTurnPaper(getState())) dispatch({ type: 'TOGGLE_DARK_MODE' });
				return;
			}
			const history = historyShortcut(e);
			if (history) {
				e.preventDefault();
				// In CINEMA: only the steps that are its own (state/history.ts).
				if (history === 'UNDO' ? canUndo(getState()) : canRedo(getState())) dispatch({ type: history });
				return;
			}

			// === EVERY MODE ===
			if (cmd && !shift && e.key.toLowerCase() === 's') {
				e.preventDefault();
				if (!e.repeat) handleSaveProject();
				return;
			}
			// Save as: only where a dialog exists (Chromium desktop); elsewhere every save is already a download.
			if (cmd && shift && e.key.toLowerCase() === 's') {
				e.preventDefault();
				if (canOverwriteFiles()) handleSaveProjectAs?.();
				return;
			}
			if (!cmd && shift && e.key === '?') {
				if (!isDrawingHeld() && !getPendingQuestion()) askAboutPendingWork(() => { discardPendingWork(); dispatch({ type: 'TOGGLE_WELCOME_MODAL' }); });
				return;
			}

			// === ANIMATION: P play/pause, , . step frames. Space stays the canvas pan. ===
			if (state.isAnimationMode && !cmd && !shift && !e.altKey) {
				if (e.key.toLowerCase() === 'p') {
					dispatch({ type: 'SET_ANIMATION_PLAYING', payload: !state.isAnimationPlaying });
					return;
				}
				if (!state.isAnimationPlaying && (e.key === ',' || e.key === '.')) {
					dispatch({ type: 'STEP_ANIMATION_FRAME', payload: e.key === '.' ? 1 : -1 });
					return;
				}
			}

			// === DRAWING MODE ONLY ===
			if (state.mode !== 'drawing') return;

			if (cmd && !shift && !e.altKey && e.key.toLowerCase() === 'c') {
				// Text picked on the page (a notice) is what the browser copies, as anywhere else.
				if (window.getSelection()?.toString()) return;
				e.preventDefault();
				if (!e.repeat) copyLayer();
				return;
			}
			// Pasting is the browser's `paste` event (usePasteLayer): held down, it is still one paste.
			if (cmd && e.repeat && e.key.toLowerCase() === 'v') { e.preventDefault(); return; }

			if (state.isAnimationMode && !cmd && !e.altKey && !state.isAnimationPlaying) {
				if (shift && e.key.toLowerCase() === 'n') {
					dispatch({ type: 'DUPLICATE_LAYER', payload: state.currentLayerIndex });
					return;
				}
				if (!shift && e.key.toLowerCase() === 'n') {
					dispatch({ type: 'ADD_LAYER' });
					return;
				}
				if (!shift && e.key.toLowerCase() === 'o') {
					dispatch({ type: 'TOGGLE_ONION_SKIN' });
					return;
				}
			}

			if (!cmd && shift && e.key.toLowerCase() === 'm') {
				mergeDown();
				return;
			}
			if (!cmd && !shift) {
				switch (e.key.toLowerCase()) {
					case 'b': dispatch({ type: 'SET_TOOL', payload: 'blob' }); return;
					case 'l': dispatch({ type: 'SET_TOOL', payload: 'brush' }); return;
					case 'e': dispatch({ type: 'SET_TOOL', payload: 'eraser' }); return;
					case 't': dispatch({ type: 'SET_TOOL', payload: 'text' }); return;
					case 'm': dispatch({ type: 'SET_TOOL', payload: 'move' }); return;
				}
				if (NEW_INTERFACE && !e.altKey && !state.isAnimationMode && e.key.toLowerCase() === 's') {
					if (!e.repeat) dispatch({ type: 'SET_LAYER_SOLO', payload: !getState().isLayerSolo });
					return;
				}
				if (e.key === '[') { dispatch({ type: 'PREV_LAYER' }); return; }
				if (e.key === ']') { dispatch({ type: 'NEXT_LAYER' }); return; }
				// ' ' is NOT handled here. It is hold-to-pan /
				// tap-to-reset, which needs the pan refs (isPanningRef, gestureRef,
				// isDrawingRef) and a keyup — all of which live in StrataCanvas, a
				// sibling of this hook's host. One owner, not two.
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [handleExportRequest, handleSaveProject, handleSaveProjectAs, mergeDown, copyLayer, dispatch, getState, state.textSession.isActive, state.mode, state.isAnimationMode, state.isAnimationPlaying, state.currentLayerIndex, state.isExporting]);
}
