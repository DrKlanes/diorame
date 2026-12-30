import { useState } from 'react';
import { useSuperRisoExport } from '../../../hooks/useSuperRisoExport';
import { useTranslation } from '../../../i18n';
import type { ExportBackground } from '../../../types/strataTypes';
import { withPiece } from '../../../utils/lazyPiece';
import { socialImage } from '../../../utils/socialExport';
import { setNextPNGBackground, setNextPNGDrawingLongSide, setNextPNGFormatSize, setNextPNGLayersZip, setNextPNGQuality, type CaptureQuality } from '../canvas/exportHandlers';
import { exportPieces } from '../canvas/exportLazy';
import { useStrata } from '../StrataContext';
import { readPngBackground, savePngBackground, type DrawFraming, type DrawOutput } from './DrawCaptureSection';

/** Every way out of the drawing that has no section of its own, and the choices they share: one place for today's menu (useExportMenu.tsx)
 *  and for «Llevar a…» (newui/export/). `close`: puts away whatever asked for it. */
export function useExportActions({ onExportSvg, close }: { onExportSvg: (format: 'svg' | 'svgz') => void; close: () => void }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const superRiso = useSuperRisoExport();
	const [background, setBackground] = useState<ExportBackground>(readPngBackground);
	// «Encuadre»: Formato by default whenever the menu opens with a frame on the canvas.
	const [framing, setFraming] = useState<DrawFraming>('format');
	// «Salida» (DRAW): one PNG, or «Capas (ZIP)» = one transparent PNG per layer, same framing and size.
	const [output, setOutput] = useState<DrawOutput>('png');

	const isCinematic = state.mode === 'cinematic';
	const layers = !isCinematic && output === 'layers';
	// «Redes» of the 3D presets' «Captura»: the view, which with Formato is the frame.
	const view = state.viewportSize;
	const social = socialImage(view.w || 1, view.h || 1, state.fxMasterEnabled && state.postProcessingEnabled.pixelArt);

	return {
		background, framing, setFraming, output, setOutput, view, social, superRiso,
		chooseBackground: (bg: ExportBackground) => { setBackground(bg); savePngBackground(bg); },
		/** Snapshot: quality (+ DRAW background), then the PNG. */
		capture: (quality: CaptureQuality) => {
			setNextPNGQuality(quality);
			setNextPNGFormatSize(null);
			setNextPNGDrawingLongSide(null);
			setNextPNGLayersZip(layers);
			if (!isCinematic) setNextPNGBackground(layers ? 'transparent' : background);
			dispatch({ type: 'REQUEST_EXPORT', payload: 'png' });
			close();
		},
		/** Video (DRAW, animation): so many loops. CINEMA's has its own section (CinemaVideoSection). */
		videoLoops: (loops: number) => {
			dispatch({ type: 'SET_ANIMATION_EXPORT_LOOPS', payload: loops });
			dispatch({ type: 'REQUEST_EXPORT', payload: 'mp4' });
			close();
		},
		gif: (scale: number) => {
			dispatch({ type: 'SET_GIF_EXPORT_SCALE', payload: scale });
			withPiece(exportPieces, t, () => dispatch({ type: 'REQUEST_EXPORT', payload: 'gif' }));
			close();
		},
		pngSequence: () => {
			withPiece(exportPieces, t, () => dispatch({ type: 'REQUEST_EXPORT', payload: 'png-sequence' }));
			close();
		},
		svg: (format: 'svg' | 'svgz') => { onExportSvg(format); close(); },
	};
}
