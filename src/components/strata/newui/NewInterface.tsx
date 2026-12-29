// The new DRAW interface: the palette in the corner, the five tools and their options, instead of ColorPalette, DrawingToolbar and
// ToolOptionsPanel. In a file of its own, downloaded only with the switch on (newInterfaceLazy.tsx).
import '@fontsource-variable/parkinsans';
import './newui.css';
import { useEffect, useRef } from 'react';
import { useTheme } from '../../../design-system/useTheme';
import { useStrata } from '../StrataContext';
import { Axis } from './axis/Axis';
import { ContactHud } from './ContactHud';
import { InkDefs, useInk } from './ink';
import { Layers } from './layers/Layers';
import { Palette } from './Palette';
import { watchContacts } from './press';
import { TextBar } from './text/TextBar';
import { setTipElement } from './tip';
import { loadTools, Tools } from './Tools';
import { setTraceElement } from './trace';
import { comeBack, stepAside, watchZones, type Zone } from './zones';

const PERF = new URLSearchParams(window.location.search).get('perf') === '1';

export function NewInterface() {
	const { dark } = useTheme();
	const { state } = useStrata();
	const ink = useInk();
	const paletteZone = useRef<Zone | null>(null), refreshTools = useRef<() => void>(() => {});
	const locked = state.isAnimationMode && state.isAnimationPlaying;
	// While a text is being written nothing steps aside: its field would lose the keyboard.
	const drawing = state.isDrawing && !state.textSession.isActive;

	useEffect(() => { if (drawing) stepAside(); else comeBack(); }, [drawing]);
	useEffect(() => {
		const off = [watchContacts(), watchZones()];
		return () => { off.forEach(stop => stop()); comeBack(true); };
	}, []);

	return (
		<div className="nu" data-dark={dark || undefined}>
			<InkDefs ink={ink} />
			<Axis />
			<Tools ink={ink} locked={locked} paletteZone={paletteZone} refreshRef={refreshTools} />
			<Palette ink={ink} dark={dark} locked={locked} paletteZone={paletteZone} onZone={() => refreshTools.current()} />
			{!state.isAnimationMode && <Layers dark={dark} />}
			{state.textSession.isActive && <TextBar />}
			<div ref={setTraceElement} className="nu-trace" aria-hidden="true" />
			<div ref={setTipElement} className="nu-tip" aria-hidden="true"><i /><span /><b /></div>
			{PERF && <ContactHud />}
		</div>
	);
}

/** With its drawings already here. */
export async function ready() {
	await loadTools();
	return NewInterface;
}
