import { useState } from 'react';
import { DiSegmentControl } from '../../../design-system';
import { useStrata } from '../StrataContext';
import { setNextPNGQuality, type CaptureQuality, setNextPNGFormatSize, setNextPNGDrawingLongSide, setNextPNGLayersZip } from '../canvas/exportHandlers';
import { framePresets, presetFits, viewSnapshotSize } from '../../../utils/formatExport';
import { flatExportState } from '../../../utils/formatGate';
import { frameInView } from '../../../utils/formatFrame';
import { flatViewCamera } from '../../../utils/flatView';
import { fitsInstagram, socialImage } from '../../../utils/socialExport';
import { pixelGridOf } from '../../../utils/pixelGrid';
import { useTranslation } from '../../../i18n';
import { ExportGroupHeader } from './exportMenuParts';
import { ExportHelper, ExportPrimary, ExportSizeList, type SizeItem } from './exportConfigParts';

type FlatFraming = 'format' | 'view';

const SIZE_KEY = 'diorame-png-size-prefs';
const readSizes = (): Record<string, string> => {
	try { return JSON.parse(window.localStorage.getItem(SIZE_KEY) || '{}') ?? {}; } catch (_) { return {}; }
};

interface FlatCaptureSectionProps {
	dark: boolean;
	/** Vista: device / HQ / Redes — ExportPill's handler. */
	onViewCapture: (quality: CaptureQuality) => void;
	close: () => void;
}

/**
 * The «Captura» block of the export popover in the flat front view (CINEMA «Plana»;
 * docs/flat-view-proposal.md §3): DRAW's framings Formato (the frame at a preset size, when there is one) and Vista
 * (the screen, ×1 / HQ), with the FX, always on the paper — no background choice. «Dibujo completo» and «Capas (ZIP)»
 * stay in DRAW. Sizes are remembered under the same key as DRAW's, as `flat:<framing>`.
 */
export function FlatCaptureSection({ dark, onViewCapture, close }: FlatCaptureSectionProps) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const format = state.format;
	const [framing, setFraming] = useState<FlatFraming>('format');
	const mode: FlatFraming = framing === 'format' && !format ? 'view' : framing;
	const [sizePrefs, setSizePrefs] = useState<Record<string, string>>(readSizes);

	const sizeKey = `flat:${mode}${mode === 'format' && format ? `:${format.type}` : ''}`;
	const chooseSize = (id: string) => setSizePrefs(prev => {
		const next = { ...prev, [sizeKey]: id };
		try { window.localStorage.setItem(SIZE_KEY, JSON.stringify(next)); } catch (_) { /* not remembered */ }
		return next;
	});

	const handleFormatCapture = (width: number, height: number, quality: CaptureQuality = 'device') => {
		setNextPNGQuality(quality);
		setNextPNGFormatSize({ width, height });
		setNextPNGDrawingLongSide(null);
		setNextPNGLayersZip(false);
		dispatch({ type: 'REQUEST_EXPORT', payload: 'png' });
		close();
	};

	type Option = SizeItem & { label: string; size: string; run: () => void };
	const options: Option[] = [];
	if (mode === 'format' && format) {
		for (const p of framePresets(format)) {
			const fits = presetFits(p);
			const size = `${p.width} × ${p.height} px`;
			options.push({
				id: p.id, label: p.name, size, disabled: !fits,
				title: p.ppi ? `${p.name} · ${t('topbar.snapshot.ppi', { n: p.ppi })}` : p.name,
				description: fits ? size : `${size} · ${t('topbar.snapshot.tooBig')}`,
				run: () => handleFormatCapture(p.width, p.height),
			});
		}
	} else {
		for (const q of ['device', 'hq'] as const) {
			const label = t(q === 'device' ? 'topbar.snapshot.deviceSize' : 'topbar.snapshot.highQuality');
			const vs = viewSnapshotSize(state.viewportSize, q);
			options.push({ id: q, label, size: `${vs.width} × ${vs.height} px`, disabled: false, title: label, description: '', run: () => onViewCapture(q) });
		}
	}
	// «Redes», last so the default stays: the same framing as a JPEG of up to 1440 px (utils/socialExport.ts).
	const seen = flatExportState(getState());
	const seenBox = mode === 'format' && seen.format ? frameInView(seen.format, flatViewCamera(seen).z, seen.isAnimationMode) : state.viewportSize;
	if (seenBox.w > 0 && seenBox.h > 0) {
		const grid = pixelGridOf(state, state.viewportSize);
		const s = grid && mode === 'format' ? socialImage(grid.cols, grid.rows, true) : socialImage(seenBox.w, seenBox.h, !!grid);
		const size = `${s.width} × ${s.height} px`;
		options.push({
			id: 'social', label: t('topbar.export.social'), size, disabled: false, title: t('topbar.export.social'), description: t('topbar.snapshot.summaryJpg', { size }),
			run: () => (mode === 'format' ? handleFormatCapture(s.width, s.height, 'social') : onViewCapture('social')),
		});
	}
	const chosen = options.find(o => o.id === sizePrefs[sizeKey] && !o.disabled) ?? options.find(o => !o.disabled) ?? null;
	const isSocial = chosen?.id === 'social';
	const summary = isSocial ? t('topbar.snapshot.summaryJpg', { size: chosen!.size }) : chosen ? t('topbar.snapshot.summaryPng', { size: chosen.size, bg: t('topbar.snapshot.bg.paper').toLowerCase() }) : '';
	const tooBigNotes = options.filter(o => o.disabled).map(o => t('topbar.snapshot.tooBigSize', { size: o.label }));

	return (
		<>
			<ExportHelper dark={dark}>{t('topbar.snapshot.flatPaperHint')}</ExportHelper>
			{format && <>
				<ExportGroupHeader label={t('topbar.snapshot.framing')} dark={dark} />
				<div style={{ padding: '2px 10px 6px' }}>
					<DiSegmentControl<FlatFraming>
						options={[
							{ value: 'format', label: t('topbar.snapshot.framing.format') },
							{ value: 'view', label: t('topbar.snapshot.framing.view') },
						]}
						value={mode}
						onChange={setFraming}
						dark={dark}
						small
					/>
				</div>
			</>}
			<ExportGroupHeader label={t('topbar.snapshot.size')} dark={dark} />
			{options.length > 3
				? <ExportSizeList items={options} value={chosen?.id ?? null} onChange={chooseSize} dark={dark} />
				: <div style={{ padding: '2px 10px 6px' }}>
					<DiSegmentControl<string>
						options={options.map(o => ({ value: o.id, label: o.label, disabled: o.disabled }))}
						value={chosen?.id ?? ''}
						onChange={chooseSize}
						dark={dark}
						small
					/>
				</div>}
			{isSocial && !fitsInstagram(seenBox.w, seenBox.h, 'image') && <ExportHelper dark={dark}>{t('topbar.snapshot.socialAspect')}</ExportHelper>}
			{tooBigNotes.map(n => <ExportHelper key={n} dark={dark}>{n}</ExportHelper>)}
			<ExportPrimary
				label={t(isSocial ? 'topbar.export.jpg' : 'topbar.export.png')}
				summary={summary}
				disabled={!chosen}
				dark={dark}
				onExport={() => chosen?.run()}
			/>
		</>
	);
}
