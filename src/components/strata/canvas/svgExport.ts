import { toast } from 'sonner';
import { exportSuccessToast } from './exportSuccessToast';
import { playSound } from '../../../utils/soundManager';
import { downloadBlob } from '../../../utils/downloadBlob';
import { analytics } from '../../../analytics/analytics';
import { Shape, type AppMode } from '../../../types/strataTypes';
import { buildSvg } from './svgDocument';
import { gradientsOf } from './svgPaint';
import { renderInputs } from './projectThumbnail';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { getFilenameBase, UNTITLED_PROJECT_SENTINEL } from '../../../constants/project';
import type { TranslationParams } from '../../../i18n';

// Same signature as in exportHandlers.ts: the caller passes its t() so toasts translate.
type TFunction = (key: string, params?: TranslationParams) => string;

/** Exports all the shapes as an SVG (or SVGZ) file, a group per layer, where DRAW shows them. */
export const exportAsSVG = async (
	exportRequest: 'svg' | 'svgz',
	shapes: Shape[],
	projectName: string,
	onFinish: () => void,
	t: TFunction,
	mode: AppMode,
): Promise<void> => {
	try {
		// All shapes including erasers (subtracted as geometry in svgGeometry.ts)
		// Imported pictures stay out: an SVG of Diorame is vector geometry only, and the user is told below.
		const visibleShapes = shapes.filter(s => s.type !== 'image');
		const imagesLeftOut = shapes.length - visibleShapes.length;

		if (visibleShapes.length === 0) {
			console.warn("No visible shapes to export");
			onFinish();
			return;
		}

		const seen = renderInputs()?.state;
		const { svg: svgContent, failures, fallbackChars } = await buildSvg(visibleShapes, seen && (z => scenePlaneScale(seen, z)), seen && gradientsOf(seen));

		const displayName = projectName === UNTITLED_PROJECT_SENTINEL
			? t('topbar.file.untitledProject')
			: projectName;
		const sanitizedName = getFilenameBase(displayName);
		let blob: Blob;
		let filename: string;

		if (exportRequest === 'svgz' && typeof CompressionStream !== 'undefined') {
			const textEncoder = new TextEncoder();
			const svgBytes = textEncoder.encode(svgContent);
			const compressedStream = new Blob([svgBytes]).stream().pipeThrough(new CompressionStream('gzip'));
			const compressedBlob = await new Response(compressedStream).blob();
			blob = compressedBlob;
			filename = `${sanitizedName}-${Date.now()}.svgz`;
		} else {
			blob = new Blob([svgContent], { type: 'image/svg+xml' });
			filename = `${sanitizedName}-${Date.now()}.svg`;
		}

		downloadBlob(blob, filename);

		const isCompressed = exportRequest === 'svgz' && typeof CompressionStream !== 'undefined';
		exportSuccessToast(t, t('toast.export.vector.successTitle'), isCompressed ? t('toast.export.vector.successDescSvgz') : t('toast.export.vector.successDescSvg'), 2000);
		if (fallbackChars > 0) {
			toast.warning(t('toast.export.vector.textFallbackTitle'), {
				description: t('toast.export.vector.textFallbackDesc', { count: fallbackChars }),
				duration: 6000,
			});
		}
		// Failed boolean ops (masked piece) and shapes whose geometry failed: never silent.
		if (failures > 0) {
			toast.warning(t('toast.export.vector.geometryFallbackTitle'), {
				description: t('toast.export.vector.geometryFallbackDesc', { count: failures }),
				duration: 6000,
			});
		}
		if (imagesLeftOut > 0) {
			toast.warning(t('toast.export.vector.imagesLeftOutTitle'), {
				description: t('toast.export.vector.imagesLeftOutDesc', { count: imagesLeftOut }),
				duration: 6000,
			});
		}
		playSound('success');
		analytics.exported(exportRequest, mode);
	} catch (e) {
		console.error("Export SVG failed", e);
		toast.error(t('toast.export.vector.errorTitle'), {
			description: t('common.pleaseRetry'),
			duration: 3000,
		});
	}
	onFinish();
};
