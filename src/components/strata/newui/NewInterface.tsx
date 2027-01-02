// The new DRAW interface: the file, undo, export and view buttons in loose pieces, the layers, the palette in the corner and the five
// tools with their options, instead of today's panels. In a file of its own, not downloaded with `?interfaz=actual` (newInterfaceLazy.tsx).
import '@fontsource-variable/parkinsans';
import './newui.css';
import './boxes.css';
import './drawn.css';
import './home/home.css';
import './export/export.css';
import './bar/frames.css';
import './owl.css';
import { useEffect, useRef } from 'react';
import { useTheme } from '../../../design-system/useTheme';
import { useStrata } from '../StrataContext';
import { Axis } from './axis/Axis';
import { ExportKey } from './bar/ExportKey';
import { FileBar } from './bar/FileBar';
import { FramesBar } from './bar/FramesBar';
import { ModeBar } from './bar/ModeBar';
import { ShowKey } from './bar/ShowKey';
import { ViewBar } from './bar/ViewBar';
import { CinemaPieces } from './cinema/CinemaPieces';
import { TakePill } from './cinema/TakePill';
import { setDrawnLook } from '../canvas/drawnLook';
import { elementSweep } from '../canvas/elementSweep';
import { setSweep } from '../canvas/sweep';
import { seenLight } from '../canvas/light';
import { SEEN_LIGHT } from '../canvas/seenLight';
import { setUnderLine } from '../canvas/underLine';
import { UNDER_LINE } from '../canvas/underPaint';
import { ContactHud } from './ContactHud';
import { DRAWN } from './drawn';
import { growColumnGrain } from './cinema/columnGrain';
import { growGrain } from './grain';
import { TourFrame } from './home/Framed';
import { Gallery } from './home/Gallery';
import { Home } from './home/Home';
import { TourEnd } from './home/TourEnd';
import { ElementMark } from './ElementMark';
import { Eyedropper } from './eyedropper/Eyedropper';
import { HelpHost, offerHelp, sendLetter, useShownInk } from './help/door';
import { InkDefs, useInk } from './ink';
import { Layers } from './layers/Layers';
import type { ExportPillProps } from '../topbar/useExportMenu';
import { MoveKeys } from './MoveKeys';
import { LogoOwl } from './LogoOwl';
import { Palette } from './Palette';
import { hangNotices, NOTICES, OneOfEach } from './notices';
import { hangPictures } from './pictures';
import { watchContacts } from './press';
import { TextBar } from './text/TextBar';
import { watchSizeKey } from './sizeKey';
import { setTipElement } from './tip';
import { loadTools, Tools } from './Tools';
import { loadWaiting, Waiting } from './waiting/Waiting';
import { setTraceElement } from './trace';
import { comeBack, stepAside, watchZones, type Zone } from './zones';

const PERF = new URLSearchParams(window.location.search).get('perf') === '1';

function DrawPieces({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const ink = useShownInk(useInk());
	const paletteZone = useRef<Zone | null>(null), refreshTools = useRef<() => void>(() => {});
	const locked = state.isAnimationMode && state.isAnimationPlaying;
	// While a text is being written nothing steps aside: its field would lose the keyboard.
	const drawing = state.isDrawing && !state.textSession.isActive;

	useEffect(() => { if (drawing) stepAside(); else comeBack(); }, [drawing]);
	useEffect(() => () => comeBack(true), []);
	useEffect(() => watchSizeKey({ getState, dispatch }), [getState, dispatch]);

	return (
		<>
			<InkDefs />
			<Axis />
			<ViewBar dark={dark} />
			<Tools ink={ink} locked={locked} paletteZone={paletteZone} refreshRef={refreshTools} />
			<Palette ink={ink} dark={dark} locked={locked} paletteZone={paletteZone} onZone={() => refreshTools.current()} />
			{state.textSession.isActive && <TextBar />}
			{state.tool === 'eraser' && state.eraser.as === 'element' && !locked && <ElementMark />}
			<Eyedropper />
			<div ref={setTraceElement} className="nu-trace" aria-hidden="true" />
		</>
	);
}

/** One for both modes: what they share (the file, the export and the layers, with their larger view open or not) stays as it was from one to the other. */
function NewInterface({ onExportSvg }: Pick<ExportPillProps, 'onExportSvg'>) {
	const { dark } = useTheme();
	const { state } = useStrata();
	const inCinema = state.mode === 'cinematic';
	useEffect(() => {
		const off = [watchContacts(), watchZones()];
		return () => off.forEach(stop => stop());
	}, []);

	return (
		<div className="nu" data-dark={dark || undefined}>
			{inCinema ? <CinemaPieces dark={dark} /> : <DrawPieces dark={dark} />}
			<Layers dark={dark} />
			<FileBar dark={dark} />
			<ExportKey dark={dark} onExportSvg={onExportSvg} />
			<div ref={setTipElement} className="nu-tip" aria-hidden="true"><i /><span /><b /></div>
			<HelpHost dark={dark} />
			{PERF && <ContactHud />}
		</div>
	);
}

/** The interface of both modes, the switch between them and the way back from hiding it all, with the drawings of DRAW's already here. */
export async function ready() {
	await loadTools();
	hangPictures();
	hangNotices();
	growGrain();
	growColumnGrain();
	void loadWaiting();
	setDrawnLook(DRAWN);
	setSweep(elementSweep);
	setUnderLine(UNDER_LINE);
	seenLight.of = SEEN_LIGHT;
	return { drawing: NewInterface, cinematic: NewInterface, modes: ModeBar, frames: FramesBar, show: ShowKey, notices: NOTICES, oneOfEach: OneOfEach, moveKeys: MoveKeys, welcome: Home, gallery: Gallery, tourFrame: TourFrame, tourEnd: TourEnd, offerHelp, sendLetter, owl: LogoOwl, waiting: Waiting, take: TakePill };
}
