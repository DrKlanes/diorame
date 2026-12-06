import { useSyncExternalStore } from 'react';
import { useStrata } from '../StrataContext';
import { useCanvasWait } from '../../../hooks/useCanvasWait';
import { useSuperRisoSessionOff } from '../../../hooks/useSuperRisoSessionOff';
import { isSuperRisoPreparing, subscribeSuperRisoPreparing } from '../canvas/superRiso/preparing';
import type { SuperRisoSettings } from '../../../types/strataTypes';

// In the words of the print shop, one per technique.
const TITLE: Readonly<Record<SuperRisoSettings['technique'], string>> = {
	riso: 'fx.superRiso.preparing.riso',
	xerox: 'fx.superRiso.preparing.xerox',
	stencil: 'fx.superRiso.preparing.stencil',
};

// Super Riso — while a technique compiles for the first time in this browser (canvas/superRiso/preparing.ts; Lab v23.31), CINEMA
// keeps painting without the effect and the canvas wait covers it (v3.26.116; a toast until the candidate was reviewed). Only while
// the effect would really be on screen: Super Riso on, FX on, CINEMA. Turning it off or leaving CINEMA removes the veil at once.
export function SuperRisoPreparing() {
	const { state } = useStrata();
	const preparing = useSyncExternalStore(subscribeSuperRisoPreparing, isSuperRisoPreparing);
	const sessionOff = useSuperRisoSessionOff();
	const on = state.postProcessingEnabled.superRiso && !sessionOff && state.fxMasterEnabled && state.mode === 'cinematic';
	useCanvasWait(preparing && on, { title: TITLE[state.postProcessing.superRiso.technique], hint: 'fx.superRiso.preparing.hint', endAtOnce: preparing });
	return null;
}
