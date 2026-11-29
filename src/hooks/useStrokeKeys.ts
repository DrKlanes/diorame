import { useEffect, useRef } from 'react';
import type { StrokeKeyEvent } from '../components/strata/canvas/strokeKeyHandler';

/**
 * Binds the keyboard of a stroke in flight (canvas/strokeKeyHandler.ts, v3.26.111) to the document, bubbling:
 * after the document listeners of modals and popovers, before the window listeners of the shortcuts. The handler is
 * rebuilt every render with that render's state; the listeners stay bound and call the latest one. A lost window is
 * a released Shift (its keyup goes elsewhere).
 */
export function useStrokeKeys(handler: (e: StrokeKeyEvent) => void): void {
	const handlerRef = useRef(handler);
	handlerRef.current = handler;
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => handlerRef.current(e);
		const onBlur = () => handlerRef.current({ type: 'keyup', key: 'Shift', ctrlKey: false, metaKey: false, preventDefault: () => {}, stopPropagation: () => {} });
		document.addEventListener('keydown', onKey);
		document.addEventListener('keyup', onKey);
		window.addEventListener('blur', onBlur);
		return () => {
			document.removeEventListener('keydown', onKey);
			document.removeEventListener('keyup', onKey);
			window.removeEventListener('blur', onBlur);
		};
	}, []);
}
