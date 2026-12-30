import { useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { LAYERS_TOOLTIP_VISITED_KEY } from '../constants/layersDiscoveryTooltip';

/** The first stroke says that somebody has been here: the tour (utils/tourFirstRun.ts) and the layers hint are only for whoever has not. */
export function useVisitMark() {
	const hasShapes = useStrata().state.shapes.length > 0;
	useEffect(() => {
		if (!hasShapes) return;
		try { if (!localStorage.getItem(LAYERS_TOOLTIP_VISITED_KEY)) localStorage.setItem(LAYERS_TOOLTIP_VISITED_KEY, 'true'); }
		catch { /* localStorage blocked: it is not kept, and nothing breaks */ }
	}, [hasShapes]);
}
