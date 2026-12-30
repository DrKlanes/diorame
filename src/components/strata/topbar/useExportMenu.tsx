import { useRef, useState } from 'react';
import { useStrata } from '../StrataContext';
import { DiSelectorPopover, DiSelectorOption } from '../popovers';
import { useTranslation } from '../../../i18n';
import { ExportGroupHeader, ExportGroupRow, ExportSeparator } from './exportMenuParts';
import { DrawCaptureSection } from './DrawCaptureSection';
import { useExportActions } from './useExportActions';
import { lazyPanel } from '../lazyPanel';
import { isFlatView } from '../../../utils/flatView';
import { fitsInstagram } from '../../../utils/socialExport';
import { ExportHelper } from './exportConfigParts';

const TimelapseSection = lazyPanel(() => import('../canvas/exportPieces').then(p => p.TimelapseSection));
const FlatCaptureSection = lazyPanel(() => import('../canvas/exportPieces').then(p => p.FlatCaptureSection));
const CinemaVideoSection = lazyPanel(() => import('../canvas/exportPieces').then(p => p.CinemaVideoSection));

export interface ExportPillProps {
	dark: boolean;
	/** Goes through useExportFlow, whose question about heavy drawings is ControlsV2's. */
	onExportSvg: (format: 'svg' | 'svgz') => void;
}

/** «Exportar»: its menu, and what its button does (ExportPill.tsx). The new interface has the same ways out in «Llevar a…» (newui/export/). */
export function useExportMenu({ dark, onExportSvg }: ExportPillProps) {
	const { state } = useStrata();
	const { t } = useTranslation();

	const [open, setOpen] = useState(false);
	const [sub, setSub] = useState<'capture' | 'timelapse' | 'video' | 'gif' | null>(null);
	const anchorRef = useRef<HTMLDivElement>(null);
	const isCinematic = state.mode === 'cinematic';
	const isAnim = state.isAnimationMode;

	const close = () => { setOpen(false); setSub(null); };
	const toggleSub = (key: 'capture' | 'timelapse' | 'video' | 'gif') =>
		setSub(s => s === key ? null : key);
	const { background, chooseBackground, framing, setFraming, output, setOutput, view, social, ...run } = useExportActions({ onExportSvg, close });

	// z-index note: DiSelectorPopover uses Z_INDEX.popover = 950, well above
	// LayersPanel / ColorPalette / FXPanel which use zIndex: 50. Safe. ✓

	const toggle = () => { setOpen(v => !v); setSub(null); setFraming('format'); };
	// Placement auto: below its button, that is in the top right corner.
	const menu = (
		<DiSelectorPopover
			anchorRef={anchorRef}
			open={open}
			onClose={close}
			dark={dark}
			placement="auto"
			align="end"
		>
			{/* ── DRAW mode ── */}
			{!isCinematic && (
				<>
					<DiSelectorOption
						title={t('topbar.file.svg')}
						onSelect={() => run.svg('svg')}
					/>
					<DiSelectorOption
						title={t('topbar.file.svgCompressed')}
						onSelect={() => run.svg('svgz')}
					/>

					<ExportSeparator dark={dark} />
					<ExportGroupHeader label={t('topbar.export.group.image')} dark={dark} />

					<ExportGroupRow
						title={t('topbar.export.capture')}
						dark={dark}
						expanded={sub === 'capture'}
						onToggle={() => toggleSub('capture')}
					/>
					{sub === 'capture' && (
						<>
							<DrawCaptureSection
								dark={dark}
								open={open}
								output={output}
								onOutput={setOutput}
								background={background}
								onBackground={chooseBackground}
								framing={framing}
								onFraming={setFraming}
								onViewCapture={run.capture}
								close={close}
							/>
						</>
					)}

					<ExportSeparator dark={dark} />
					<DiSelectorOption
						title={t('topbar.export.superRiso')}
						description={t('topbar.export.superRisoDesc')}
						onSelect={run.superRiso}
					/>

					{/* «Movimiento»: the timelapse lives here, as a video, with the row pattern of CINEMA's Vídeo and GIF.
					    Its Encuadre is the one «Captura» uses (shared state, resolved: no Formato without a frame). */}
					<ExportSeparator dark={dark} />
					<ExportGroupHeader label={t('topbar.export.group.motion')} dark={dark} />
					<ExportGroupRow
						title={t('topbar.export.timelapse')}
						dark={dark}
						expanded={sub === 'timelapse'}
						onToggle={() => toggleSub('timelapse')}
					/>
					{sub === 'timelapse' && (
						<TimelapseSection
							dark={dark}
							open={open}
							framing={framing === 'format' && !state.format ? 'view' : framing}
							onFraming={setFraming}
							close={close}
						/>
					)}

					{isAnim && (
						<>
							<ExportGroupRow
								title={t('topbar.record.video')}
								dark={dark}
								expanded={sub === 'video'}
								onToggle={() => toggleSub('video')}
							/>
							{sub === 'video' && (
								<>
									<DiSelectorOption title="×1" description={t('topbar.record.videoLoop1Desc')} onSelect={() => run.videoLoops(1)} />
									<DiSelectorOption title="×3" description={t('topbar.record.videoLoop2Desc')} onSelect={() => run.videoLoops(3)} />
									<DiSelectorOption title="×6" description={t('topbar.record.videoLoop3Desc')} onSelect={() => run.videoLoops(6)} />
								</>
							)}

							<ExportGroupRow
								title="GIF"
								dark={dark}
								expanded={sub === 'gif'}
								onToggle={() => toggleSub('gif')}
							/>
							{sub === 'gif' && (
								<>
									<DiSelectorOption title="100%" description={t('topbar.record.gifFullDesc')}    onSelect={() => run.gif(1)}    />
									<DiSelectorOption title="50%"  description={t('topbar.record.gifHalfDesc')}    onSelect={() => run.gif(0.5)}  />
									<DiSelectorOption title="25%"  description={t('topbar.record.gifQuarterDesc')} onSelect={() => run.gif(0.25)} />
								</>
							)}

							<DiSelectorOption title={t('topbar.export.pngSeq')} onSelect={run.pngSequence} />
						</>
					)}
				</>
			)}

			{/* ── CINEMA mode ── */}
			{isCinematic && (
				<>
					<ExportGroupHeader label={t('topbar.export.group.image')} dark={dark} />

					<ExportGroupRow
						title={t('topbar.export.capture')}
						dark={dark}
						expanded={sub === 'capture'}
						onToggle={() => toggleSub('capture')}
					/>
					{sub === 'capture' && isFlatView(state) && (
						<FlatCaptureSection dark={dark} onViewCapture={run.capture} close={close} />
					)}
					{sub === 'capture' && !isFlatView(state) && (
						<>
							<DiSelectorOption title={t('topbar.snapshot.deviceSize')} onSelect={() => run.capture('device')} />
							<DiSelectorOption title={t('topbar.snapshot.highQuality')} onSelect={() => run.capture('hq')} />
							<DiSelectorOption title={t('topbar.export.social')} description={t('topbar.snapshot.summaryJpg', { size: `${social.width} × ${social.height} px` })} onSelect={() => run.capture('social')} />
							{!fitsInstagram(view.w, view.h, 'image') && <ExportHelper dark={dark}>{t('topbar.snapshot.socialAspect')}</ExportHelper>}
						</>
					)}

					<ExportSeparator dark={dark} />
					<ExportGroupHeader label={t('topbar.export.group.motion')} dark={dark} />

					{/* The clip rendered frame by frame, with its settings (length, start, rate, size). */}
					<ExportGroupRow
						title={t('topbar.record.video')}
						dark={dark}
						expanded={sub === 'video'}
						onToggle={() => toggleSub('video')}
					/>
					{sub === 'video' && <CinemaVideoSection dark={dark} close={close} />}

					{isAnim && (
						<>
							<ExportGroupRow
								title="GIF"
								dark={dark}
								expanded={sub === 'gif'}
								onToggle={() => toggleSub('gif')}
							/>
							{sub === 'gif' && (
								<>
									<DiSelectorOption title="100%" description={t('topbar.record.gifFullDesc')}    onSelect={() => run.gif(1)}    />
									<DiSelectorOption title="50%"  description={t('topbar.record.gifHalfDesc')}    onSelect={() => run.gif(0.5)}  />
									<DiSelectorOption title="25%"  description={t('topbar.record.gifQuarterDesc')} onSelect={() => run.gif(0.25)} />
								</>
							)}

							<DiSelectorOption title={t('topbar.export.pngSeq')} onSelect={run.pngSequence} />
						</>
					)}
				</>
			)}
		</DiSelectorPopover>
	);
	return { open, toggle, anchorRef, menu };
}
