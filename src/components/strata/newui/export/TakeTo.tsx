// «Llevar a…»: the one place from which the drawing goes out, with every destination in sight, all alike. Pressing one brings what it
// gives, in a line, and its settings under them, in the same panel. What each one asks and does is what today's menu does (topbar/useExportActions.ts and its sections).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../../../../i18n';
import { getAnimationFrames } from '../../../../utils/animationFrames';
import { isFlatView } from '../../../../utils/flatView';
import { viewSnapshotSize } from '../../../../utils/formatExport';
import { fitsInstagram } from '../../../../utils/socialExport';
import { TABLE_PUBLIC, tableWay } from '../../../../utils/tableLaunch';
import { canShowDiorama, showDrawingInViewer } from '../../../../utils/viewerOpen';
import { analytics } from '../../../../analytics/analytics';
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
/** The most destinations in one row. More are two rows of the same grid, the one on top filled first. */
const IN_A_ROW = 5;
/** Who moves the camera of a video of CINEMA. */
type Mover = 'own' | 'me';
/** How long what it had stays, while the panel closes over it. */
const LEAVES_MS = 180;

export function TakeTo({ dark, onExportSvg, isOpen, close }: ExportPillProps & { isOpen: boolean; close: () => void }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const { background, chooseBackground, framing, setFraming, output, setOutput, view, social, ...run } = useExportActions({ onExportSvg, close });
	const [chosen, setChosen] = useState('capture'), [svg, setSvg] = useState<'svg' | 'svgz'>('svg'), [loops, setLoops] = useState(1), [scale, setScale] = useState(1), [quality, setQuality] = useState<CaptureQuality>('hq');
	const [picked, setMover] = useState<Mover | null>(null), [hasTable, setTable] = useState(false);
	const [foot, setFoot] = useState<HTMLDivElement | null>(null), look = useMemo(() => lookAt(foot), [foot]);
	const room = useRef<HTMLDivElement>(null);

	const [isLeaving, setLeaving] = useState(false), wasOpen = useRef(false);
	useLayoutEffect(() => {
		if (isOpen) { wasOpen.current = true; setFraming('format'); setMover(null); return; }
		if (!wasOpen.current) return;
		setLeaving(true);
		const timer = window.setTimeout(setLeaving, LEAVES_MS, false);
		return () => clearTimeout(timer);
	}, [isOpen, setFraming]);
	const isShown = isOpen || isLeaving;

	const inCinema = state.mode === 'cinematic', isAnimation = state.isAnimationMode;
	// The Free camera is the one that is moved by hand: with it, that is what is asked first.
	const isFree = isOrbitView(state), mover: Mover = picked ?? (isFree ? 'me' : 'own');
	/** `says`: what is taken away, in one line. */
	const all: { id: string; name: string; says: string; icon: GlyphName; is: boolean }[] = [
		{ id: 'capture', name: t('take.image'), says: t(inCinema ? 'take.image.says.cinema' : 'take.image.says'), icon: 'capture', is: true },
		{ id: 'svg', name: t('topbar.file.svg'), says: t('take.svg.says'), icon: 'svg', is: !inCinema },
		{ id: 'timelapse', name: t('take.timelapse'), says: t('take.timelapse.says'), icon: 'timelapse', is: !inCinema },
		{ id: 'video', name: t('topbar.record.video'), says: t(!inCinema ? 'take.video.says' : mover === 'own' ? 'take.video.says.own' : isFree ? 'take.video.says.me' : 'take.video.says.free'), icon: 'video', is: inCinema || isAnimation },
		{ id: 'gif', name: 'GIF', says: t('take.gif.says'), icon: 'gif', is: isAnimation },
		{ id: 'sequence', name: t('take.sequence'), says: t('take.sequence.says'), icon: 'sequence', is: isAnimation },
		{ id: 'diorama', name: t('topbar.mode.diorama'), says: t(isAnimation ? 'topbar.export.dioramaOff' : hasTable ? 'take.diorama.says' : 'take.diorama.says.phone'), icon: 'diorama', is: true },
		{ id: 'print', name: t('take.lab'), says: t(inCinema ? 'take.lab.says.cinema' : 'take.lab.says'), icon: 'print', is: true },
	];
	const there = all.filter(d => d.is), { id: at, says } = there.find(d => d.id === chosen) ?? there[0];
	const columns = there.length > IN_A_ROW ? Math.ceil(there.length / 2) : there.length;

	// The table is promised only where there is one: on a computer, the diorama goes to a phone.
	useEffect(() => { if (TABLE_PUBLIC && isOpen) void tableWay().then(way => setTable(!!way)); }, [isOpen]);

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
					<ExportPrimary dark={dark} label={t('shortcuts.label.exportSvg')} summary="" onExport={() => run.svg(svg)} />
				</>
			);
			case 'timelapse': return <TimelapseSection dark={dark} open={isOpen} framing={framing === 'format' && !state.format ? 'view' : framing} onFraming={setFraming} close={close} />;
			case 'video': return inCinema ? (
				<>
					<ExportSetting<Mover> dark={dark} label={t('take.video.camera')} value={mover} onChange={setMover} options={[{ value: 'own', label: t('take.video.own') }, { value: 'me', label: t('take.video.me') }]} />
					{mover === 'own' ? <CinemaVideoSection key="own" dark={dark} close={close} only="video" /> : isFree ? <CinemaVideoSection key="me" dark={dark} close={close} only="take" />
						: <ExportPrimary dark={dark} label={t('take.video.toFree')} summary="" onExport={() => { setMover('me'); dispatch({ type: 'SET_CINEMATIC_TYPE', payload: 'orbit' }); analytics.cameraPreset('orbit'); }} />}
				</>
			) : (
				<>
					<ExportSetting<number> dark={dark} label={t('topbar.video.loops')} value={loops} onChange={setLoops} options={LOOPS.map(n => ({ value: n, label: `×${n}` }))} />
					<ExportPrimary dark={dark} label={t('topbar.export.video')} summary={t(loops === 1 ? 'topbar.record.videoLoop1Desc' : loops === 3 ? 'topbar.record.videoLoop2Desc' : 'topbar.record.videoLoop3Desc')} onExport={() => run.videoLoops(loops)} />
				</>
			);
			case 'gif': return (
				<>
					<ExportSetting<number> dark={dark} label={t('topbar.snapshot.size')} value={scale} onChange={setScale} options={SCALES.map(k => ({ value: k, label: `${k * 100}%` }))} />
					<ExportPrimary dark={dark} label={t('topbar.export.gif')} summary={t(scale === 1 ? 'topbar.record.gifFullDesc' : scale === .5 ? 'topbar.record.gifHalfDesc' : 'topbar.record.gifQuarterDesc')} onExport={() => run.gif(scale)} />
				</>
			);
			case 'sequence': return <ExportPrimary dark={dark} label={t('topbar.export.pngSeqExport')} summary={t('topbar.export.pngSeqSummary', { n: getAnimationFrames(state).length })} onExport={run.pngSequence} />;
			case 'diorama': return <ExportPrimary dark={dark} label={t('topbar.mode.dioramaTooltip')} disabled={!canShowDiorama(state)} onExport={() => { close(); showDrawingInViewer(getState()); }}
				summary={isAnimation || canShowDiorama(state) ? '' : t('topbar.snapshot.drawingEmpty')} />;
			default: return <ExportPrimary dark={dark} label={t('topbar.export.printOpen')} summary="" onExport={() => { close(); run.superRiso(); }} />;
		}
	};

	if (!isShown) return null;
	return (
		<ExportLookContext.Provider value={look}>
			<div ref={room} className="nu-take-room">
				<div role="radiogroup" aria-label={t('topbar.export.takeTo')} className="nu-places" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
					{there.map(d => (
						<button key={d.id} type="button" role="radio" aria-checked={d.id === at} aria-label={d.name} aria-description={d.id === 'print' ? t('take.lab.opens') : undefined} data-to={d.id} onClick={() => setChosen(d.id)}>
							<i><Icon name={d.icon} />{d.id === 'print' && <Icon name="export" size={14} />}</i><span>{d.name}</span>
						</button>
					))}
				</div>
				<div key={at} className="nu-sets"><p>{says}</p>{settings()}</div>
			</div>
			<div ref={setFoot} className="nu-take-foot" />
		</ExportLookContext.Provider>
	);
}
