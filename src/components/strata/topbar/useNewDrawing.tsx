import { useState } from 'react';
import { UNTITLED_PROJECT_SENTINEL } from '../../../constants/project';
import { isDrawingHeld } from '../../../utils/heldDrawing';
import { ClearCanvasAlertV2 } from '../modals/ClearCanvasAlertV2';
import { useStrata } from '../StrataContext';

/** «Nuevo»: its question and what follows, for today's bar (DocumentPill.tsx) and the new one (newui/bar/FileBar.tsx). */
export function useNewDrawing(dark: boolean) {
	const { dispatch } = useStrata();
	const [open, setOpen] = useState(false);
	const confirm = () => {
		// The name first: renaming marks the project dirty and CLEAR_CANVAS resets that, so a new project starts clean.
		dispatch({ type: 'SET_PROJECT_NAME', payload: UNTITLED_PROJECT_SENTINEL });
		dispatch({ type: 'CLEAR_CANVAS' });
		dispatch({ type: 'UPDATE_CAMERA', payload: { x: 0, y: 0, z: 0, rotation: 0 } });
		setOpen(false);
	};
	return { ask: () => { if (!isDrawingHeld()) setOpen(true); }, question: <ClearCanvasAlertV2 open={open} onClose={() => setOpen(false)} onConfirm={confirm} dark={dark} /> };
}
