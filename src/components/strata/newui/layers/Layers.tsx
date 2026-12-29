// The layers of the new interface: a strip of sheets on the right edge, each one framing what is painted on it, that comes apart
// when you come near; and beside it, unfolded, the larger view, where a layer is taken nearer or further and past the others.
// Pressing the layer already chosen opens its options beside it (LayerTab.tsx). In DRAW, outside animation mode: there the layers are frames, and today's panel has their list. Unfolded or not is the same
// open or closed as CINEMA's «Espacio» (hooks/useEspacioOpen.ts).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { analytics } from '../../../../analytics/analytics';
import { IMAGE_ACCEPT } from '../../../../constants/imageImport';
import { MAX_LAYERS } from '../../../../constants/layers';
import { setEspacioOpen, useEspacioOpen } from '../../../../hooks/useEspacioOpen';
import { useImageImport } from '../../../../hooks/useImageImport';
import { useLayersDiscoveryTooltip } from '../../../../hooks/useLayersDiscoveryTooltip';
import { useLayerThumbs, type LayerThumbs } from '../../../../hooks/useLayerThumbs';
import { useTranslation } from '../../../../i18n';
import { canAddImage } from '../../../../state/images';
import { KEY_STEP } from '../../../../utils/espacioGeometry';
import { positionList, positionRange } from '../../../../utils/layerDepth';
import { flashLayer } from '../../../../utils/layerFlash';
import { LayersDiscoveryTooltip } from '../../layers/LayersDiscoveryTooltip';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import { listen, type Control } from '../press';
import { hideTip, nameOnHover, tipAbove, tipBeside, type Tip } from '../tip';
import { openZone, removeZone } from '../zones';
import { carryPictures } from './carry';
import { framed } from './geometry';
import { LayerKeyButton, LayerTab } from './LayerTab';
import { makeLayers } from './makeLayers';
import { settleLayers } from './settle';
import { useLayerKeys } from './useLayerKeys';
import { useLayerTab } from './useLayerTab';
import { useStripLight } from './useStripLight';

const SMALL = { width: 180, frame: framed, carry: carryPictures }, LARGE = { width: 640, carry: carryPictures };
/** What is always at hand under the sheets, after a new layer and a picture. The rest, in the options of each layer. */
const AT_HAND = ['duplicate', 'merge'];
const TWICE_MS = 450;
const STEPS: Record<string, number> = { ArrowUp: KEY_STEP, ArrowRight: KEY_STEP, ArrowDown: -KEY_STEP, ArrowLeft: -KEY_STEP, PageUp: 1, PageDown: -1 };

function Picture({ source }: { source: HTMLCanvasElement | null }) {
	const ref = useRef<HTMLCanvasElement>(null);
	// Before the paint: a sheet that takes the picture of another never shows the old one.
	useLayoutEffect(() => {
		const canvas = ref.current!;
		canvas.width = source?.width || 1; canvas.height = source?.height || 1;
		if (source?.width) canvas.getContext('2d')?.drawImage(source, 0, 0);
	}, [source]);
	return <canvas ref={ref} />;
}
/** The pictures of the larger view: only while it is there. */
function Large({ give }: { give: (pictures: LayerThumbs | null) => void }) {
	const pictures = useLayerThumbs(LARGE);
	useLayoutEffect(() => { give(pictures); });
	useEffect(() => () => give(null), [give]);
	return null;
}

export function Layers({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t, language } = useTranslation();
	const rootRef = useRef<HTMLDivElement>(null), slabRef = useRef<HTMLDivElement>(null), fileRef = useRef<HTMLInputElement>(null), largeRef = useRef<LayerThumbs | null>(null);
	const [layers] = useState(() => makeLayers(() => rootRef.current));
	const wide = useEspacioOpen(), small = useLayerThumbs(SMALL), keys = useLayerKeys(), importPictures = useImageImport();
	const hint = useLayersDiscoveryTooltip(), light = useStripLight();
	const { totalLayers, currentLayerIndex, hiddenLayers, locked3DLayers, layerPositions } = state;
	const indexes = Array.from({ length: totalLayers }, (_, i) => i);
	const whole = state.moveAllLayers && state.tool === 'move';
	const tab = useLayerTab(rootRef, layers, wide);

	const [giveLarge] = useState(() => (pictures: LayerThumbs | null) => { largeRef.current = pictures; if (pictures) { layers.now.pictures = pictures.thumbs; layers.draw(); } });
	useLayoutEffect(() => { layers.show(small, largeRef.current, dark); layers.take(getState()); });
	useLayoutEffect(() => { layers.widen(wide); }, [layers, wide]);
	useLayoutEffect(() => { layers.tab(tab.isOpen, wide); }, [layers, tab.isOpen, wide]);
	useEffect(() => {
		window.addEventListener('resize', layers.draw);
		return () => { window.removeEventListener('resize', layers.draw); layers.zone.kept = false; removeZone(layers.zone); };
	}, [layers]);

	const choose = (layer: number) => {
		if (layer !== getState().currentLayerIndex) dispatch({ type: 'SET_CURRENT_LAYER', payload: layer });
		flashLayer(layer);
	};
	const nameOf = (layer: number) => t('layers.row.name', { n: layer + 1 });
	const canAdd = totalLayers < MAX_LAYERS, canImport = canAddImage(state);
	const buttons: Record<string, { tip: Tip; act?: () => void }> = {
		wide: { tip: { text: t(wide ? 'layers.panel.collapse' : 'layers.panel.expand') }, act: () => { tab.close(); setEspacioOpen(!wide); } },
		add: { tip: { text: t('layers.action.add') }, act: canAdd ? () => { dispatch({ type: 'ADD_LAYER' }); analytics.layerAdded(totalLayers + 1); } : undefined },
		image: { tip: { text: t('layers.action.importImage') } },
		...Object.fromEntries(keys.map(k => [k.id, { tip: { text: k.name, shortcut: k.shortcut }, act: k.off ? undefined : () => { if (k.leaves) tab.close(); k.act(); } }])),
	};
	const finish = () => {
		const done = layers.drop();
		hideTip();
		if (done) settleLayers(dispatch, getState(), done.from, done.to, done.positions);
	};
	const cancel = () => { layers.cancel(); hideTip(); };
	const lastTap = useRef({ layer: -1, at: 0 });

	const find = (target: Element, x: number, y: number): Control | null => {
		const open = () => openZone(layers.zone);
		const key = target.closest('[data-key]')?.getAttribute('data-key');
		// The one that opens the file picker is the browser's own click (its onClick): taken here, it would not reach it.
		if (key === 'image') { open(); return null; }
		if (key) return { open, tap: buttons[key]?.act };
		const eye = target.closest('[data-eye]');
		if (eye) return { tap: () => dispatch({ type: 'TOGGLE_LAYER_VISIBILITY', payload: Number(eye.getAttribute('data-eye')) }) };
		const sheet = target.closest('[data-sheet]');
		if (sheet) {
			const layer = Number(sheet.getAttribute('data-sheet')), again = layer === currentLayerIndex && !wide;
			let from = 0;
			return {
				open, tap: () => { if (again) tab.toggle(); else { tab.close(); choose(layer); } },
				drag: { begin: () => { tab.close(); from = layers.strip.begin(layer); choose(layer); }, move: (_dx, dy) => layers.strip.move(from + dy), end: finish, cancel },
			};
		}
		if (!target.closest('.nu-tower')) return { open };
		const layer = layers.layerAt(x, y);
		if (layer === null) return null;
		return {
			tap: () => {
				const now = performance.now(), again = lastTap.current.layer === layer && now - lastTap.current.at < TWICE_MS;
				lastTap.current = { layer: again ? -1 : layer, at: now };
				if (again) dispatch({ type: 'RESET_LAYER_POSITION', payload: layer }); else choose(layer);
			},
			drag: {
				begin: () => { layers.depth.begin(layer); choose(layer); },
				move: (_dx, dy, nowX, nowY) => {
					const p = layers.depth.move(-dy).toLocaleString(language, { maximumFractionDigits: 1 });
					tipAbove({ left: nowX, right: nowX, top: nowY - 14, bottom: nowY }, { text: t('espacio.readout', { n: layer + 1, p }) }, 0);
				},
				end: finish, cancel,
			},
		};
	};
	const say = (target: Element) => {
		const el = target.closest<HTMLElement>('[data-key], [data-eye], [data-sheet]');
		if (!el) return;
		const { key, eye, sheet } = el.dataset;
		// Its options say it already.
		if (tab.isOpen && Number(sheet) === currentLayerIndex) return;
		const tip = key ? buttons[key]?.tip : { text: sheet !== undefined ? nameOf(Number(sheet)) : t(hiddenLayers.includes(Number(eye)) ? 'espacio.layer.show' : 'espacio.layer.hide', { n: Number(eye) + 1 }) };
		if (!tip) return;
		// Of the options and of the larger view, over each button; of the strip, beside all of it, and nothing while one of its panels is open.
		if (eye || el.closest('.nu-tab, .nu-foot')) tipAbove(el.getBoundingClientRect(), tip, 0);
		else if (!wide && !tab.isOpen) { const { top, bottom } = el.getBoundingClientRect(), { left, right } = slabRef.current!.getBoundingClientRect(); tipBeside('left', { left, right, top, bottom }, tip); }
	};
	const latest = useRef({ find, say });
	latest.current = { find, say };
	useEffect(() => {
		const root = rootRef.current!;
		const focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(layers.zone); };
		root.addEventListener('focusin', focus);
		const off = [listen(root, (...at) => latest.current.find(...at)), nameOnHover(root, target => latest.current.say(target))];
		return () => { root.removeEventListener('focusin', focus); off.forEach(stop => stop()); };
	}, [layers]);

	/** The marks of the rail, with the keyboard: the step of undo is one, when the key is let go. */
	const moving = useRef(false);
	const settle = () => { if (moving.current) { moving.current = false; dispatch({ type: 'COMMIT_LAYER_POSITIONS' }); } };
	const keyDown = (layer: number) => (e: React.KeyboardEvent) => {
		const here = positionList(layerPositions, totalLayers)[layer], range = positionRange(layerPositions, totalLayers, layer);
		const to = e.key === 'Home' ? range.min : e.key === 'End' ? range.max : e.key in STEPS ? Math.round((here + STEPS[e.key]) * 10) / 10 : null;
		if (to === null && e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Delete') return;
		e.preventDefault();
		e.stopPropagation();
		if (to !== null) { moving.current = true; dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: layer, position: to } }); }
		else if (e.key === 'Delete') dispatch({ type: 'RESET_LAYER_POSITION', payload: layer });
		else choose(layer);
	};

	return (
		<>
			<div ref={rootRef} className="nu-layers" data-wide={wide || undefined} data-layers-panel>
				<div ref={slabRef} className="nu-slab" />
				<button type="button" className="nu-key" data-key="wide" aria-label={buttons.wide.tip.text} aria-expanded={wide}><i /><Icon name="layers" /></button>
				{indexes.map(i => (
					<button key={i} type="button" className="nu-sheet" data-sheet={i} aria-label={t('layers.row.goTo', { n: i + 1 })} aria-pressed={i === currentLayerIndex} aria-expanded={i === currentLayerIndex && !wide ? tab.isOpen : undefined}
						data-hidden={hiddenLayers.includes(i) || undefined} data-with={whole || undefined}>
						<Picture source={small.thumbs[i]} />
						{locked3DLayers.includes(i) && <b />}
						{light?.layer === i && <span key={light.id} aria-hidden className="di-layer-flash nu-lit" />}
					</button>
				))}
				<LayerTab name={nameOf(currentLayerIndex)} keys={keys} isOpen={tab.isOpen} />
				<div className="nu-four">
					<button type="button" className="nu-key" data-key="add" aria-label={buttons.add.tip.text} disabled={!canAdd}><Icon name="plus" /></button>
					<button type="button" className="nu-key" data-key="image" data-native aria-label={buttons.image.tip.text} disabled={!canImport} onClick={() => fileRef.current?.click()}><Icon name="image" /></button>
					{keys.filter(k => AT_HAND.includes(k.id)).map(k => <LayerKeyButton key={k.id} of={k} />)}
				</div>
				<input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={e => {
					const files = Array.from(e.target.files ?? []);
					e.target.value = '';
					if (files.length) importPictures(files);
				}} />
				{wide && <Large give={giveLarge} />}
				<div className="nu-view" role="group" aria-label={t('espacio.title')}>
					<canvas className="nu-tower" />
					{indexes.map(i => {
						const p = positionList(layerPositions, totalLayers)[i], { min, max } = positionRange(layerPositions, totalLayers, i), off = hiddenLayers.includes(i);
						return (
							<div key={i}>
								<button type="button" className="nu-eye" data-eye={i} data-off={off || undefined} aria-label={t(off ? 'espacio.layer.show' : 'espacio.layer.hide', { n: i + 1 })}><Icon name={off ? 'eyeOff' : 'eye'} /></button>
								<span className="nu-mark" role="slider" tabIndex={0} aria-label={nameOf(i)} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={p}
									aria-valuetext={t('espacio.layer.position', { p: p.toLocaleString(language, { maximumFractionDigits: 2 }) })} onKeyDown={keyDown(i)} onKeyUp={settle} onBlur={settle} />
							</div>
						);
					})}
					<div className="nu-foot">
						<span>{nameOf(currentLayerIndex)}</span>
						{/* There each layer has its eye beside it. */}
						{keys.filter(k => k.id !== 'eye').map(k => <LayerKeyButton key={k.id} of={k} />)}
					</div>
				</div>
			</div>
			<LayersDiscoveryTooltip anchorRef={slabRef} open={hint.isOpen} dark={dark} onDismiss={hint.dismiss} />
		</>
	);
}
