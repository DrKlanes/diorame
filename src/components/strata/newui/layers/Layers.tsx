// The layers of the new interface: a strip of sheets on the right edge, each one framing what is painted on it, that comes apart
// when you come near; and beside it, unfolded, the larger view, where a layer is taken nearer or further and past the others.
// Pressing the layer already chosen opens its options beside it (LayerTab.tsx). The same piece in DRAW and in CINEMA, where the larger view
// is «Espacio» (hooks/useEspacioOpen.ts) and no layer is made. In animation mode the layers are frames, each one with its number on its sheet: in DRAW
// they are put in time on the strip, the first one at the bottom (in the place of layers/FrameList.tsx); in depth, in the larger view, they do not go
// past one another.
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
import { isAnimationFlat, positionList, positionRange } from '../../../../utils/layerDepth';
import { flashLayer } from '../../../../utils/layerFlash';
import { getAnimationFrames } from '../../../../utils/animationFrames';
import { isFlatView } from '../../../../utils/flatView';
import { useIsAnimationBarStacked } from '../../../../hooks/useTopBarRoom';
import { LayersDiscoveryTooltip } from '../../layers/LayersDiscoveryTooltip';
import { useStrata } from '../../StrataContext';
import { DIAL } from '../gesture';
import { Icon } from '../glyphs';
import { isFinger, listen, type Control } from '../press';
import { hideTip, nameOnHover, tipAbove, tipBeside, tipUnder, type Tip } from '../tip';
import { openZone, removeZone } from '../zones';
import { carryPictures } from './carry';
import { framed } from './geometry';
import { LayerActions, LayerKeyButton, LayerTab } from './LayerTab';
import { makeLayers } from './makeLayers';
import { placeLayers, settleLayers } from './settle';
import { useLayerKeys } from './useLayerKeys';
import { useLayerTab } from './useLayerTab';
import { useStripLight } from './useStripLight';

const SMALL = { width: 180, frame: framed, carry: carryPictures }, LARGE = { width: 640, carry: carryPictures };
/** What is always at hand over the sheets, after a new layer and a picture. The rest, in the options of each layer. */
const AT_HAND = ['duplicate', 'merge'];
const TWICE_MS = 450;
/** The row of the animation, under the top bar. */
const ROW = 48;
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
	const inCinema = state.mode === 'cinematic', isAnimation = state.isAnimationMode, isPlaying = isAnimation && state.isAnimationPlaying, isDepthless = isAnimationFlat(state);
	const lower = useIsAnimationBarStacked() && isAnimation ? ROW : 0;
	const wide = useEspacioOpen() && !isDepthless, small = useLayerThumbs(SMALL), keys = useLayerKeys(), importPictures = useImageImport();
	const hint = useLayersDiscoveryTooltip(), light = useStripLight();
	const { totalLayers, currentLayerIndex, hiddenLayers, locked3DLayers, layerPositions } = state;
	const indexes = Array.from({ length: totalLayers }, (_, i) => i);
	const whole = state.moveAllLayers && state.tool === 'move';
	const tab = useLayerTab(rootRef, layers, wide);
	/** Playing, in DRAW nothing of the layers is touched, as with the palette. */
	const isLocked = isPlaying && !inCinema, frames = isAnimation ? getAnimationFrames(state) : null;
	useLayoutEffect(() => { rootRef.current!.inert = isLocked; if (isLocked) tab.close(); });

	const [giveLarge] = useState(() => (pictures: LayerThumbs | null) => { largeRef.current = pictures; if (pictures) { layers.now.pictures = pictures.thumbs; layers.draw(); } });
	useLayoutEffect(() => { layers.stand(inCinema, lower); layers.show(small, largeRef.current, dark); layers.take(getState()); });
	const isPlaced = useRef(false);
	useLayoutEffect(() => { layers.widen(wide, !isPlaced.current); isPlaced.current = true; }, [layers, wide]);
	// The notices come out beside the strip and never over its buttons (boxes.css).
	useEffect(() => { document.documentElement.dataset.layers = wide ? 'wide' : 'strip'; return () => { delete document.documentElement.dataset.layers; }; }, [wide]);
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
	/** The frame a layer is, or what it is instead. */
	const frameOf = (layer: number) => { const n = frames?.indexOf(layer) ?? -1; return n >= 0 ? t('layers.row.frame', { n: n + 1 }) : t(!small.inked[layer] ? 'layers.row.empty' : hiddenLayers.includes(layer) ? 'layers.row.hidden' : 'layers.row.background'); };
	const canAdd = totalLayers < MAX_LAYERS, canImport = canAddImage(state);
	const buttons: Record<string, { tip: Tip; act?: () => void }> = {
		wide: isDepthless
			? { tip: { text: t('layers.panel.expand') }, act: () => tipBeside('left', slabRef.current!.getBoundingClientRect(), { text: t(isFlatView(state) ? 'topbar.anim.flatView' : 'espacio.off.flatAnim') }, DIAL.noticeMs) }
			: { tip: { text: t(wide ? 'layers.panel.collapse' : 'layers.panel.expand') }, act: () => { tab.close(); setEspacioOpen(!wide); } },
		add: { tip: { text: t('layers.action.add') }, act: canAdd ? () => { dispatch({ type: 'ADD_LAYER' }); analytics.layerAdded(totalLayers + 1); } : undefined },
		image: { tip: { text: t('layers.action.importImage') } },
		...Object.fromEntries(keys.map(k => [k.id, { tip: { text: k.name, shortcut: k.shortcut }, act: k.off ? undefined : () => { if (k.leaves) tab.close(); k.act(); } }])),
	};
	const finish = () => {
		const done = layers.drop();
		hideTip();
		if (done) settleLayers(dispatch, getState(), done.from, done.to, done.positions);
	};
	/** In a paused animation only one frame is on the canvas: moving another one goes to it. While it plays they all go by. */
	const goTo = (layer: number) => { if (!isAnimation) choose(layer); else if (!isPlaying && getAnimationFrames(getState()).includes(layer)) choose(layer); };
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
			const layer = Number(sheet.getAttribute('data-sheet')), again = layer === currentLayerIndex && !wide && !isPlaying;
			const cancel = () => { layers.cancel(); hideTip(); };
			if (inCinema && isFinger() && !wide && !isDepthless && layers.isTight()) return { open, tap: () => { tab.close(); setEspacioOpen(true); choose(layer); } };
			let from = 0;
			return {
				open, tap: () => { if (again) tab.toggle(); else { tab.close(); choose(layer); } },
				drag: isAnimation && inCinema ? undefined : { begin: () => { tab.close(); from = layers.strip.begin(layer); choose(layer); }, move: (_dx, dy) => layers.strip.move(from + dy), end: finish, cancel },
			};
		}
		if (!target.closest('.nu-tower')) return { open };
		const layer = layers.layerAt(x, y);
		if (layer === null) return null;
		let sites: readonly number[] = [];
		return {
			tap: () => {
				const now = performance.now(), again = lastTap.current.layer === layer && now - lastTap.current.at < TWICE_MS;
				lastTap.current = { layer: again ? -1 : layer, at: now };
				if (again) dispatch({ type: 'RESET_LAYER_POSITION', payload: layer }); else choose(layer);
			},
			drag: {
				begin: () => { layers.depth.begin(layer); sites = positionList(getState().layerPositions, totalLayers); goTo(layer); },
				move: (_dx, dy, nowX, nowY) => {
					const { at, positions } = layers.depth.move(-dy), p = at.toLocaleString(language, { maximumFractionDigits: 1 });
					tipAbove({ left: nowX, right: nowX, top: nowY - 14, bottom: nowY }, { text: t('espacio.readout', { n: layer + 1, p }) }, 0);
					// In CINEMA it is seen as it goes; past another layer, when it is let go, which is when they change places.
					if (inCinema) placeLayers(dispatch, getState(), positions ?? sites);
				},
				end: finish,
				cancel: () => { layers.cancel(); hideTip(); if (inCinema) placeLayers(dispatch, getState(), sites); },
			},
		};
	};
	const say = (target: Element) => {
		const el = target.closest<HTMLElement>('[data-key], [data-eye], [data-sheet]');
		if (!el) return;
		const { key, eye, sheet } = el.dataset;
		// Its options say it already.
		if (tab.isOpen && Number(sheet) === currentLayerIndex) return;
		const tip = key ? buttons[key]?.tip : { text: sheet !== undefined ? (frames ? frameOf : nameOf)(Number(sheet)) : t(hiddenLayers.includes(Number(eye)) ? 'espacio.layer.show' : 'espacio.layer.hide', { n: Number(eye) + 1 }) };
		if (!tip) return;
		// Of the options and of the larger view, by each button; of the strip, beside all of it, and nothing while one of its panels is open.
		if (wide && key) {
			// In the free room beside the buttons: over none of them, nor over an eye.
			const box = el.getBoundingClientRect(), { left } = (rootRef.current!.querySelector('.nu-four') ?? rootRef.current!.querySelector('.nu-eye'))!.getBoundingClientRect();
			if (el.closest('.nu-four')) tipBeside('left', { left, right: left, top: box.top, bottom: box.bottom }, tip);
			else tipUnder(box, left, tip);
		} else if (eye || el.closest('.nu-tab')) tipAbove(el.getBoundingClientRect(), tip, 0);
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
	// Hidden or in another mode with a key still down: what it moved is its step too.
	useEffect(() => () => { if (moving.current) dispatch({ type: 'COMMIT_LAYER_POSITIONS' }); }, [dispatch]);
	const keyDown = (layer: number) => (e: React.KeyboardEvent) => {
		const here = positionList(layerPositions, totalLayers)[layer], range = positionRange(layerPositions, totalLayers, layer);
		// With Shift, to the next whole mark.
		const by = STEPS[e.key], next = () => (!e.shiftKey && Math.abs(by) < 1 ? Math.round((here + by) * 10) / 10 : by > 0 ? Math.floor(here + 1) : Math.ceil(here - 1));
		const to = e.key === 'Home' ? range.min : e.key === 'End' ? range.max : e.key in STEPS ? next() : null, isBack = e.key === 'Delete' || e.key === 'Backspace';
		if (to === null && e.key !== 'Enter' && e.key !== ' ' && !isBack) return;
		e.preventDefault();
		e.stopPropagation();
		if (to !== null) { moving.current = true; if (isAnimation) goTo(layer); dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: layer, position: to } }); }
		else if (isBack) { settle(); dispatch({ type: 'RESET_LAYER_POSITION', payload: layer }); }
		else choose(layer);
	};

	const notes = (i: number) => [t('espacio.layer.position', { p: positionList(layerPositions, totalLayers)[i].toLocaleString(language, { maximumFractionDigits: 2 }) }),
		hiddenLayers.includes(i) && t('espacio.layer.hidden'), locked3DLayers.includes(i) && t('espacio.layer.pinned'), !small.inked[i] && t('espacio.layer.empty')].filter(Boolean).join(', ');

	return (
		<>
			<div ref={rootRef} className="nu-layers" data-wide={wide || undefined} data-locked={isLocked || undefined} data-layers-panel style={lower ? { marginTop: lower } : undefined}>
				<div ref={slabRef} className="nu-slab" />
				<button type="button" className="nu-key" data-key="wide" aria-label={buttons.wide.tip.text} aria-expanded={wide} aria-disabled={isDepthless || undefined}><i /><Icon name="layers" /></button>
				{!inCinema && <div className="nu-four">
					<button type="button" className="nu-key" data-key="add" aria-label={buttons.add.tip.text} disabled={!canAdd}><Icon name="plus" /></button>
					<button type="button" className="nu-key" data-key="image" data-native aria-label={buttons.image.tip.text} disabled={!canImport} onClick={() => fileRef.current?.click()}><Icon name="image" /></button>
					{keys.filter(k => AT_HAND.includes(k.id)).map(k => <LayerKeyButton key={k.id} of={k} />)}
				</div>}
				{indexes.map(i => (
					<button key={i} type="button" className="nu-sheet" data-sheet={i} aria-label={`${t('layers.row.goTo', { n: i + 1 })}${frames ? `, ${frameOf(i)}` : ''}`} aria-pressed={i === currentLayerIndex} aria-expanded={i === currentLayerIndex && !wide && !isPlaying ? tab.isOpen : undefined}
						data-hidden={hiddenLayers.includes(i) || undefined} data-with={whole || undefined}>
						<Picture source={small.thumbs[i]} />
						{locked3DLayers.includes(i) && <b />}
						{frames?.includes(i) && <em aria-hidden>{frames.indexOf(i) + 1}</em>}
						{light?.layer === i && <span key={light.id} aria-hidden className="di-layer-flash nu-lit" />}
					</button>
				))}
				<LayerTab name={nameOf(currentLayerIndex)} keys={keys} isOpen={tab.isOpen} />
				<input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={e => {
					const files = Array.from(e.target.files ?? []);
					e.target.value = '';
					if (files.length) importPictures(files);
				}} />
				{wide && <Large give={giveLarge} />}
				<div className="nu-view" role="group" aria-label={t('espacio.title')}>
					{/* There each layer has its eye beside it. */}
					<div className="nu-crown"><LayerActions name={nameOf(currentLayerIndex)} keys={keys} without="eye" /></div>
					<canvas className="nu-tower" />
					{indexes.map(i => {
						const p = positionList(layerPositions, totalLayers)[i], { min, max } = positionRange(layerPositions, totalLayers, i), off = hiddenLayers.includes(i);
						return (
							<div key={i}>
								<button type="button" className="nu-eye" data-eye={i} data-off={off || undefined} aria-label={t(off ? 'espacio.layer.show' : 'espacio.layer.hide', { n: i + 1 })}><Icon name={off ? 'eyeOff' : 'eye'} /></button>
								<span className="nu-mark" role="slider" tabIndex={0} aria-label={nameOf(i)} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={p}
									aria-valuetext={notes(i)} onKeyDown={keyDown(i)} onKeyUp={settle} onBlur={settle} />
							</div>
						);
					})}
				</div>
			</div>
			<LayersDiscoveryTooltip anchorRef={slabRef} open={hint.isOpen} dark={dark} onDismiss={hint.dismiss} />
		</>
	);
}
