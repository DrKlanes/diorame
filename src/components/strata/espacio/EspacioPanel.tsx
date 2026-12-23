import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useStrata } from '../StrataContext';
import { DiPanel, DiActionButton } from '../../../design-system';
import { T, TYPE, SPACE, RADIUS, dk } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { setEspacioOpen, toggleEspacio, useEspacioOpen } from '../../../hooks/useEspacioOpen';
import { useLayerThumbs } from '../../../hooks/useLayerThumbs';
import { usePaletteHeight } from '../../../hooks/usePaletteHeight';
import { useIsCameraBarNarrow } from '../../../hooks/useIsCameraBarCompact';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { bandDrop, rightPanelInsets, LAYER_PILL, VIEW_PILL } from '../../../utils/panelLayout';
import { isAnimationFlat, positionList } from '../../../utils/layerDepth';
import { isFlatView } from '../../../utils/flatView';
import { STAGE } from '../../../utils/espacioGeometry';
import { OffReason } from '../OffReason';
import { EspacioStage } from './EspacioStage';

// «Espacio»: the window that shows the layers standing in depth, from one fixed angle, and lets each one be dragged
// to its place. One window, open or closed for both modes (useEspacioOpen), in the place of each:
// - DRAW: it IS the layer panel unfolded. The arrow of the layer pill opens it, docked to the pill's left; the pill
//   stays, and its buttons act on the layer chosen in the window.
// - CINEMA: above the view pill (bottom left), which holds its button.
// In animation mode the layers are frames, and each mode has its own say over them: in DRAW they are put in time (the
// layer panel unfolds into its list, layers/FrameList.tsx), in CINEMA in depth, here. Played flat there is no depth to
// put them in: no window, and the button says why.

const PADDING = 12;
const ROW = 30;                                  // header and footer: the height of a DiActionButton
const CHROME = 2 * ROW + 2 * 8 + 2 * PADDING + 2;    // header, footer, the two gaps, the panel's padding and its border
const MIN_SCALE = 0.6;

/** CINEMA's button for the window, in the view pill. In DRAW the arrow of the layer pill opens it. */
export function EspacioButton({ dark }: { dark: boolean }) {
	const { state } = useStrata();
	const { t } = useTranslation();
	const open = useEspacioOpen();
	const isFlat = isAnimationFlat(state);
	const name = t(state.isAnimationMode ? 'espacio.open.anim' : 'espacio.open');
	return (
		<OffReason name={name} reason={isFlat ? t(isFlatView(state) ? 'topbar.anim.flatView' : 'espacio.off.flatAnim') : null} side="top">
			<DiActionButton
				name="espacio"
				onClick={toggleEspacio}
				dark={dark}
				disabled={isFlat}
				active={open && !isFlat}
				tooltip={isFlat ? undefined : name}
				ariaLabel={name}
			/>
		</OffReason>
	);
}

export function EspacioPanel() {
	const { state } = useStrata();
	const open = useEspacioOpen();
	if (!open || (state.mode === 'drawing' ? state.isAnimationMode : isAnimationFlat(state))) return null;
	return <EspacioWindow />;
}

function EspacioWindow() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t, language } = useTranslation();
	const isCameraBarNarrow = useIsCameraBarNarrow();
	const isStandalone = useIsStandalone();
	const inDraw = state.mode === 'drawing';
	const paletteHeight = usePaletteHeight(inDraw);
	const pictures = useLayerThumbs();
	const [held, setHeld] = useState<number | null>(null);

	// The band it lives in, by the arithmetic of the side panels (utils/panelLayout.ts): never over the top bar.
	// DRAW: beside the layer pill, down to the palette. CINEMA: down to the view pill, standing on it.
	const insets = rightPanelInsets(paletteHeight, isStandalone);
	const pillBottom = isCameraBarNarrow ? VIEW_PILL.raised : VIEW_PILL.edge;
	const band: React.CSSProperties = inDraw
		? { top: insets.top, bottom: insets.bottom, right: SPACE.edge + LAYER_PILL.width + LAYER_PILL.gap, alignItems: 'flex-start' }
		: {
			top: insets.top,
			bottom: `calc(env(safe-area-inset-bottom, 0px) + ${pillBottom + VIEW_PILL.height + 8}px)`,
			left: VIEW_PILL.edge,
			alignItems: 'flex-end',
		};

	// A short band (a small landscape screen) shrinks the stage instead of cutting it.
	// `drop`, DRAW only: how far down the band the window sits to share the layer pill's centre, which is the screen's.
	// When the palette grows (gradient controls) the window gives way upwards before it shrinks.
	const bandRef = useRef<HTMLDivElement>(null);
	const [fit, setFit] = useState({ scale: 1, drop: 0 });
	useLayoutEffect(() => {
		const band = bandRef.current;
		if (!band) return;
		const measure = () => {
			const scale = Math.min(1, Math.max(MIN_SCALE, (band.clientHeight - CHROME) / STAGE.h));
			const height = CHROME + STAGE.h * scale;
			const drop = bandDrop(band, height);
			setFit(was => (was.scale === scale && was.drop === drop ? was : { scale, drop }));
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(band);
		window.addEventListener('resize', measure);
		return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
	}, []);
	const scale = fit.scale;

	const formatPosition = useCallback((p: number) => p.toLocaleString(language, { maximumFractionDigits: 2 }), [language]);

	const moved = state.layerPositions !== null;
	const anim = state.isAnimationMode;
	const pinned = state.locked3DLayers.includes(state.currentLayerIndex);
	const muted = dk(dark, T.muted, T.textDarkMuted);
	const text = dk(dark, T.dark, T.textDark);
	const small = { fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: TYPE.controlLabel.size, color: muted, whiteSpace: 'nowrap' } as const;
	const readout = held !== null && held < state.totalLayers
		? t('espacio.readout', { n: held + 1, p: formatPosition(positionList(state.layerPositions, state.totalLayers)[held]) })
		: t(moved ? 'espacio.hint.reset' : anim ? 'espacio.hint.drag.anim' : 'espacio.hint.drag');

	// Only the panel takes the pointer, and not while a stroke is being drawn: a stroke that runs over it goes on (ControlsV2).
	return (
		<div ref={bandRef} style={{ position: 'absolute', ...band, zIndex: 50, display: 'flex', pointerEvents: 'none' }}>
			<DiPanel dark={dark} radius={RADIUS.panel} padding={`${PADDING}px`} style={{ pointerEvents: state.isDrawing ? 'none' : 'auto', marginTop: inDraw ? fit.drop : 0 }}>
				<div role="group" aria-label={t('espacio.title')} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
					<div style={{ display: 'flex', alignItems: 'center', gap: 2, height: ROW, flexShrink: 0 }}>
						<span style={{
							fontFamily: TYPE.panelHeader.family,
							fontWeight: TYPE.panelHeader.weight,
							fontSize: TYPE.panelHeader.size,
							letterSpacing: TYPE.panelHeader.letterSpacing,
							textTransform: TYPE.panelHeader.textTransform,
							color: text,
							flexGrow: 1,
							paddingLeft: 4,
						}}>
							{t('espacio.title')}
						</span>
						{/* What is pressed has an icon and the wash of every Diorame button; what only informs is bare, muted text. */}
						<DiActionButton
							name="spread-1"
							onClick={() => dispatch({ type: 'RESET_LAYER_POSITIONS' })}
							dark={dark}
							disabled={!moved}
							label={t('espacio.spread')}
							tooltip={t('espacio.spread.tooltip')}
						/>
						<DiActionButton name="x" onClick={() => setEspacioOpen(false)} dark={dark} tooltip={t('espacio.close')} iconSize={16} />
					</div>

					<EspacioStage dark={dark} scale={scale} pictures={pictures} held={held} onHeld={setHeld} formatPosition={formatPosition} />

					<div style={{ display: 'flex', alignItems: 'center', height: ROW, flexShrink: 0, width: STAGE.w * scale }}>
						<span style={{ width: ROW, flexShrink: 0 }} />
						<span aria-live="polite" style={{ ...small, color: held !== null ? text : muted, flex: 1, minWidth: 0, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
							{readout}
						</span>
						{/* The pin of the layer chosen here: it stays put while CINEMA's camera moves. */}
						<DiActionButton
							name={pinned ? 'pin' : 'pin-off'}
							onClick={() => dispatch({ type: 'TOGGLE_3D_LOCK', payload: state.currentLayerIndex })}
							dark={dark}
							active={pinned}
							// While the animation plays, the layer chosen is another one at every frame.
							disabled={anim && state.isAnimationPlaying}
							tooltip={t(anim ? (pinned ? 'layers.action.unpin.anim' : 'layers.action.pin.anim') : (pinned ? 'layers.action.unpin' : 'layers.action.pin'))}
						/>
					</div>
				</div>
			</DiPanel>
		</div>
	);
}
