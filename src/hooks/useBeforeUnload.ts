import { useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { drawingToKeep } from '../utils/heldDrawing';

export function useBeforeUnload() {
	const { state, getState } = useStrata();

	useEffect(() => {
		if (!state.isDirty) return;

		const handler = (e: BeforeUnloadEvent) => {
			// What the help was trying is not work to lose.
			if (!drawingToKeep(getState()).isDirty) return;
			e.preventDefault();
			e.returnValue = '';
		};

		window.addEventListener('beforeunload', handler);
		return () => window.removeEventListener('beforeunload', handler);
	}, [state.isDirty, getState]);
}
