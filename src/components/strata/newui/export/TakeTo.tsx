// «Llevar a…»: the one place from which the drawing goes out, with every destination in sight, by families. Pressing one brings its
// settings under them, in the same panel. What each one asks and does is what today's menu does (topbar/useExportActions.ts and its sections).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../../../../i18n';
import { getAnimationFrames } from '../../../../utils/animationFrames';
import { isFlatView } from '../../../../utils/flatView';
import { viewSnapshotSize } from '../../../../utils/formatExport';
import { fitsInstagram } from '../../../../utils/socialExport';
import { canShowDiorama, showDrawingInViewer } from '../../../../utils/viewerOpen';
import type { CaptureQuality } from '../../canvas/exportHandlers';
import { isOrbitView } from '../../canvas/orbitTake';
import { lazyPanel } from '../../lazyPanel';
import { useStrata } from '../../StrataContext';
import { DrawCaptureSection } from '../../topbar/DrawCaptureSection';
import { ExportHelper, ExportLookContext, ExportPrimary, ExportSetting } from '../../topbar/exportConfigParts';
import { useExportActions } from '../../topbar/useExportActions';
import type { ExportPillProps } from '../../topbar/useExportMenu';
import { Icon, type GlyphName } from '../glyphs';
import { hideTip, nameOnHover, tipAbove } from '../tip';
import { lookAt } from './look';

const TimelapseSection = lazyPanel(() => import('../../canvas/exportPieces').then(p => p.TimelapseSection));
const FlatCaptureSection = lazyPanel(() => import('../../canvas/exportPieces').then(p => p.FlatCaptureSection));
const CinemaVideoSection = lazyPanel(() => import('../../canvas/exportPieces').then(p => p.CinemaVideoSection));

const LOOPS = [1, 3, 6], SCALES = [1, .5, .25];
type Family = 'image' | 'motion' | 'depth' | 'print';
const ROWS: Family[][] = [['image', 'motion'], ['depth', 'print']];
/** How long what it had stays, while the panel closes over it. */
const LEAVES_MS = 180;

export function TakeTo({ dark, onExportSvg, isOpen, close }: ExportPillProps & { isOpen: boolean; close: () => void }) {
	const { state, getState } = useStrata();
	const { t } = useTranslation();
	const { background, chooseBackground, framing, setFraming, output, setOutput, view, social, ...run } = useExportActions({ onExportSvg, close });
	const [chosen, setChosen] = useState('capture'), [svg, setSvg] = useState<'svg' | 'svgz'>('svg'), [loops, setLoops] = useState(1), [scale, setScale] = useState(1), [quality, setQuality] = useState<CaptureQuality>('hq');
	const [foot, setFoot] = useState<HTMLDivElement | null>(null), look = useMemo(() => lookAt(foot), [foot]);
	const room = useRef<HTMLDivElement>(null);

	const [isLeaving, setLeaving] = useState(false), wasOpen = useRef(false);
	useLayoutEffect(() => {
		if (isOpen) { wasOpen.current = true; setFraming('format'); return; }
		if (!wasOpen.current) return;
		setLeaving(true);
		const timer = window.setTimeout(setLeaving, LEAVES_MS, false);
		return () => clearTimeout(timer);
	}, [isOpen, setFraming]);
	const isShown = isOpen || isLeaving;

	const inCinema = state.mode === 'cinematic', isAnimation = state.isAnimationMode;
	const all: { id: string; family: Family; name: string; icon: GlyphName; is: boolean }[] = [
		{ id: 'capture', family: 'image', name: t('topbar.export.capture'), icon: 'capture', is: true },
		{ id: 'svg', family: 'image', name: t('topbar.file.svg'), icon: 'svg', is: !inCinema },
		{ id: 'timelapse', family: 'motion', name: t('topbar.export.timelapse'), icon: 'timelapse', is: !inCinema },
		{ id: 'video', family: 'motion', name: t('topbar.record.video'), icon: 'video', is: inCinema || isAnimation },
		{ id: 'take', family: 'motion', name: t('topbar.video.take.group'), icon: 'take', is: inCinema },
		{ id: 'gif', family: 'motion', name: 'GIF', icon: 'gif', is: isAnimation },
		{ id: 'sequence', family: 'motion', name: t('topbar.export.pngSeq'), icon: 'sequence', is: isAnimation },
		{ id: 'diorama', family: 'depth', name: t('topbar.mode.diorama'), icon: 'diorama', is: true },
		{ id: 'print', family: 'print', name: t('topbar.export.superRiso'), icon: 'print', is: !inCinema },
	];
	const there = all.filter(d => d.is), at = (there.find(d => d.id === chosen) ?? there[0]).id;

	useEffect(() => {
		const el = room.current;
		if (!el) return;
		const off = nameOnHover(el, target => { const o = target.closest<HTMLElement>('[data-says]'); if (o) tipAbove(o.getBoundingClientRect(), { text: o.dataset.says! }, 0); });
		return () => { off(); hideTip(); };
	}, [isShown]);

	const settings = () => {
		switch (at) {
			case 'capture': {
				if (!inCinema) return <DrawCaptureSection dark={dark} open={isOpen} output={output} onOutput={setOutput} background={background} onBackground={chooseBackground} framing={framing} onFraming={setFraming} onViewCapture={run.capture} close={close} />;
				if (isFlatView(state)) return <FlatCaptureSection dark={dark} onViewCapture={run.capture} close={close} />;
				const isSocial = quality === 'social', size = isSocial ? social : viewSnapshotSize(view, quality);
				return (
					<>
						<ExportSetting<CaptureQuality> dark={dark} label={t('topbar.snapshot.size')} value={quality} onChange={setQuality} options={[
							{ value: 'device', label: t('topbar.snapshot.deviceSize') }, { value: 'hq', label: t('topbar.snapshot.highQuality') }, { value: 'social', label: t('topbar.export.social') },
						]} />
						{isSocial && !fitsInstagram(view.w, view.h, 'image') && <ExportHelper dark={dark}>{t('topbar.snapshot.socialAspect')}</ExportHelper>}
						<ExportPrimary dark={dark} label={t(isSocial ? 'topbar.export.jpg' : 'topbar.export.png')} onExport={() => run.capture(quality)}
							summary={isSocial ? t('topbar.snapshot.summaryJpg', { size: `${size.width} × ${size.height} px` }) : `${size.width} × ${size.height} px`} />
					</>
				);
			}
			case 'svg': return (
				<>
					<ExportSetting<'svg' | 'svgz'> dark={dark} label={t('shortcuts.category.file')} value={svg} onChange={setSvg} options={[{ value: 'svg', label: t('topbar.file.svg') }, { value: 'svgz', label: t('topbar.file.svgCompressed') }]} />
					<ExportPrimary dark={dark} label={t('shortcuts.label.exportSvg')} summary={t('topbar.export.svgSummary')} onExport={() => run.svg(svg)} />
				</>
			);
			case 'timelapse': return <TimelapseSection dark={dark} open={isOpen} framing={framing === 'format' && !state.format ? 'view' : framing} onFraming={setFraming} close={close} />;
			case 'video': return inCinema ? <CinemaVideoSection dark={dark} close={close} only="video" /> : (
				<>
					<ExportSetting<number> dark={dark} label={t('topbar.video.loops')} value={loops} onChange={setLoops} options={LOOPS.map(n => ({ value: n, label: `×${n}` }))} />
					<ExportPrimary dark={dark} label={t('topbar.export.video')} summary={t(loops === 1 ? 'topbar.record.videoLoop1Desc' : loops === 3 ? 'topbar.record.videoLoop2Desc' : 'topbar.record.videoLoop3Desc')} onExport={() => run.videoLoops(loops)} />
				</>
			);
			// It is what the Free camera is moved like: the others go on their own.
			case 'take': return isOrbitView(state) ? <CinemaVideoSection dark={dark} close={close} only="take" /> : <ExportPrimary dark={dark} label={t('topbar.video.take.record')} summary={t('topbar.export.takeOff')} disabled onExport={() => {}} />;
			case 'gif': return (
				<>
					<ExportSetting<number> dark={dark} label={t('topbar.snapshot.size')} value={scale} onChange={setScale} options={SCALES.map(k => ({ value: k, label: `${k * 100}%` }))} />
					<ExportPrimary dark={dark} label={t('topbar.export.gif')} summary={t(scale === 1 ? 'topbar.record.gifFullDesc' : scale === .5 ? 'topbar.record.gifHalfDesc' : 'topbar.record.gifQuarterDesc')} onExport={() => run.gif(scale)} />
				</>
			);
			case 'sequence': return <ExportPrimary dark={dark} label={t('topbar.export.pngSeqExport')} summary={t('topbar.export.pngSeqSummary', { n: getAnimationFrames(state).length })} onExport={run.pngSequence} />;
			case 'diorama': return <ExportPrimary dark={dark} label={t('topbar.mode.dioramaTooltip')} disabled={!canShowDiorama(state)} onExport={() => { close(); showDrawingInViewer(getState()); }}
				summary={t(isAnimation ? 'topbar.export.dioramaOff' : canShowDiorama(state) ? 'topbar.export.dioramaSummary' : 'topbar.snapshot.drawingEmpty')} />;
			default: return <ExportPrimary dark={dark} label={t('topbar.export.printOpen')} summary={t('topbar.export.superRisoDesc')} onExport={() => { close(); run.superRiso(); }} />;
		}
	};

	if (!isShown) return null;
	return (
		<ExportLookContext.Provider value={look}>
			<div ref={room} className="nu-take-room">
				<div role="radiogroup" aria-label={t('topbar.export.takeTo')} className="nu-places">
					{ROWS.map((families, i) => (
						<div key={i}>
							{families.map(family => {
								const mine = there.filter(d => d.family === family);
								return mine.length > 0 && (
									<section key={family}>
										<small>{t(`topbar.export.group.${family}`)}</small>
										<div>{mine.map(d => <button key={d.id} type="button" role="radio" aria-checked={d.id === at} aria-label={d.name} data-to={d.id} onClick={() => setChosen(d.id)}><i><Icon name={d.icon} /></i><span>{d.name}</span></button>)}</div>
									</section>
								);
							})}
						</div>
					))}
				</div>
				<div key={at} className="nu-sets">{settings()}</div>
			</div>
			<div ref={setFoot} className="nu-take-foot" />
		</ExportLookContext.Provider>
	);
}
