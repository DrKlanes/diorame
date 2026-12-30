import { useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { writeCopy } from '../utils/autosave';
import { buildAutosaveData } from '../utils/diorPayload';
import { drawingToKeep } from '../utils/heldDrawing';
import { getPendingWork } from '../utils/pendingWork';
import { setSaveBeforeReload } from '../utils/reloadFresh';

/** «Recargar» in a notice promises the drawing comes back, and the autosave writes 1.5 s after the last change: pressed
 *  sooner, the reload won. The same record, written by the same function, before leaving (v3.36.2). */
export function useSaveBeforeReload(): void {
	const { getState } = useStrata();
	useEffect(() => {
		setSaveBeforeReload(async () => {
			const state = drawingToKeep(getState());
			// As in useAutoSave: with last session's drawing still waiting for an answer, it is not written over.
			if (!state.isDirty || (getPendingWork() && state.isWelcomeModalOpen)) return;
			await writeCopy(buildAutosaveData(state));
		});
		return () => setSaveBeforeReload(null);
	}, [getState]);
}
