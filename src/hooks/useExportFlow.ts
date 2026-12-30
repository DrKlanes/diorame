import { useState, useCallback } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { exportPieces } from '../components/strata/canvas/exportLazy';
import { useTranslation } from '../i18n';
import { isDrawingHeld } from '../utils/heldDrawing';
import { withPiece } from '../utils/lazyPiece';

const COMPLEXITY_THRESHOLD = 800;

export function useExportFlow() {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const [pendingExportFormat, setPendingExportFormat] = useState<'svg' | 'svgz' | null>(null);
	const [showComplexityWarning, setShowComplexityWarning] = useState(false);

	const request = useCallback((format: 'svg' | 'svgz') => withPiece(exportPieces, t, () => dispatch({ type: 'REQUEST_EXPORT', payload: format })), [t, dispatch]);

	const handleExportRequest = useCallback((format: 'svg' | 'svgz') => {
		if (isDrawingHeld()) return;
		const totalShapes = state.shapes
			? state.shapes.filter(s => !state.hiddenLayers.includes(s.zIndex)).length
			: 0;
		if (totalShapes > COMPLEXITY_THRESHOLD) {
			setPendingExportFormat(format);
			setShowComplexityWarning(true);
		} else {
			request(format);
		}
	}, [state.shapes, state.hiddenLayers, request]);

	const handleProceedWithExport = useCallback(() => {
		if (pendingExportFormat) {
			request(pendingExportFormat);
		}
		setShowComplexityWarning(false);
		setPendingExportFormat(null);
	}, [pendingExportFormat, request]);

	const handleCancelExport = useCallback(() => {
		setShowComplexityWarning(false);
		setPendingExportFormat(null);
	}, []);

	const handleUseCompressedExport = useCallback(() => {
		request('svgz');
		setShowComplexityWarning(false);
		setPendingExportFormat(null);
	}, [request]);

	const shapeCount = state.shapes
		? state.shapes.filter(s => !state.hiddenLayers.includes(s.zIndex)).length
		: 0;

	return {
		handleExportRequest,
		handleProceedWithExport,
		handleCancelExport,
		handleUseCompressedExport,
		showComplexityWarning,
		shapeCount,
	};
}
