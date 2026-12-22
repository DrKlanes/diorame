import { useEffect, useRef } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { platform } from '../platform';
import { isViewerOpen } from '../utils/viewerOpen';
import { toolAfterPencilTap } from '../utils/pencilTap';
import type { ToolType } from '../types/strataTypes';

// The Pencil's double tap, where the platform tells of it (the iPad app; nothing on the web). Only while drawing, never
// in the middle of a stroke, a text or an export. The tool before the current one is remembered here: it is nobody
// else's business.
export function usePencilDoubleTap(): void {
	const { state, dispatch, getState } = useStrata();
	const lastRef = useRef<ToolType>(state.tool);
	const previousRef = useRef<ToolType | null>(null);
	if (state.tool !== lastRef.current) {
		previousRef.current = lastRef.current;
		lastRef.current = state.tool;
	}

	useEffect(() => platform.pencil?.onDoubleTap(wants => {
		const now = getState();
		if (now.mode !== 'drawing' || now.isDrawing || now.textSession.isActive || now.isExporting || isViewerOpen()) return;
		const next = toolAfterPencilTap(wants, now.tool, previousRef.current);
		if (next) dispatch({ type: 'SET_TOOL', payload: next });
	}), [dispatch, getState]);
}
