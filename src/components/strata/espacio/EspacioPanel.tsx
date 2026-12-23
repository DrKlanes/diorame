import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useStrata } from '../StrataContext';
import { DiPanel, DiActionButton } from '../../../design-system';
import { T, TYPE, SPACE, RADIUS, dk } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { EnhancedTooltip } from '../../ui/enhanced-tooltip';
import { setEspacioOpen, toggleEspacio, useEspacioOpen } from '../../../hooks/useEspacioOpen';
import { useLayerThumbs } from '../../../hooks/useLayerThumbs';
import { useIsCameraBarCompact } from '../../../hooks/useIsCameraBarCompact';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { rightPanelInsets, CAMERA_BAR_HEIGHT } from '../../../utils/panelLayout';
import { positionList } from '../../../utils/layerDepth';
import { STAGE } from '../../../utils/espacioGeometry';
import { EspacioStage } from './EspacioStage';

// «Espacio»: the window that shows the layers standing in depth, from one fixed angle, and lets each one be dragged
// to its place. The same window in the same spot in DRAW and in CINEMA: left edge, centred in the free band between
// the top bar and whatever sits at the bottom. Closed until one of its two buttons opens it.

const PADDING = 12;
const CHROME = 30 + 18 + 2 * 8 + 2 * PADDING;   // header, footer, the two gaps and the panel's padding
const MIN_SCALE = 0.6;
const VIEW_PILLS_HEIGHT = 42;                    // DRAW's pills at the bottom left (ControlsV2)

/** Opens and closes the window. `label`: with its name beside the icon (the expanded layer panel). */
export function EspacioButton({ dark, label = false }: { dark: boolean; label?: boolean }) {
	const { state } = useStrata();
	const { t } = useTranslation();
	const open = useEspacioOpen();
	return (
		<DiActionButton
			name="espacio"
			onClick={toggleEspacio}
			dark={dark}
			// Layers are frames in animation mode: there is no depth to place them in.
			disabled={state.isAnimationMode}
			active={open && !state.isAnimationMode}
			label={label ? t('espacio.title') : undefined}
			tooltip={t('espacio.open')}
		/>
	);
}

export function EspacioPanel() {
	const { state } = useStrata();
	const open = useEspacioOpen();
	if (!open || state.isAnimationMode) return null;
	return <EspacioWindow />;
}

function EspacioWindow() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t, language } = useTranslation();
	const isCameraBarCompact = useIsCameraBarCompact();
	const isStandalone = useIsStandalone();
	const pictures = useLayerThumbs();
	const [held, setHeld] = useState<number | null>(null);

	// The band is the same arithmetic as the right panels' (utils/panelLayout.ts): only the edge differs.
	const bottomHeight = state.mode === 'cinematic' ? (isCameraBarCompact ? CAMERA_BAR_HEIGHT.compact : CAMERA_BAR_HEIGHT.wide) : VIEW_PILLS_HEIGHT;
	const insets = rightPanelInsets(bottomHeight, isStandalone);

	// A short window (a small landscape screen) shrinks the stage instead of cutting it.
	const bandRef = useRef<HTMLDivElement>(null);
	const [scale, setScale] = useState(1);
	useLayoutEffect(() => {
		const band = bandRef.current;
		if (!band) return;
		const fit = () => setScale(Math.min(1, Math.max(MIN_SCALE, (band.clientHeight - CHROME) / STAGE.h)));
		fit();
		const observer = new ResizeObserver(fit);
		observer.observe(band);
		return () => observer.disconnect();
	}, []);

	const formatPosition = useCallback((p: number) => p.toLocaleString(language, { maximumFractionDigits: 2 }), [language]);

	const moved = state.layerPositions !== null;
	const muted = dk(dark, T.muted, T.textDarkMuted);
	const text = dk(dark, T.dark, T.textDark);
	const small = { fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: TYPE.controlLabel.size, color: muted, whiteSpace: 'nowrap' } as const;
	const readout = held !== null && held < state.totalLayers
		? t('espacio.readout', { n: held + 1, p: formatPosition(positionList(state.layerPositions, state.totalLayers)[held]) })
		: moved ? t('espacio.hint.reset') : t('espacio.hint.drag');

	// Only the panel takes the pointer, and not while a stroke is being drawn: a stroke that runs over it goes on (ControlsV2).
	return (
		<div ref={bandRef} style={{ position: 'absolute', top: insets.top, bottom: insets.bottom, left: SPACE.edge, zIndex: 50, display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
			<DiPanel dark={dark} radius={RADIUS.panel} padding={`${PADDING}px`} style={{ pointerEvents: state.isDrawing ? 'none' : 'auto' }}>
				<div role="group" aria-label={t('espacio.title')} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
					<div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 30, flexShrink: 0 }}>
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
						<EnhancedTooltip content={t('espacio.spread.tooltip')} side="bottom">
							<button
								type="button"
								onClick={moved ? () => dispatch({ type: 'RESET_LAYER_POSITIONS' }) : undefined}
								aria-disabled={!moved || undefined}
								// An immediate action keeps no focus (DiActionButton).
								onMouseDown={(e) => e.preventDefault()}
								style={{
									...small,
									fontWeight: TYPE.controlLabel.weight,
									color: text,
									height: 30,
									padding: '0 8px',
									border: 'none',
									borderRadius: RADIUS.iconBtn,
									background: 'none',
									cursor: 'pointer',
									opacity: moved ? 1 : 0.3,
									pointerEvents: moved ? undefined : 'none',
								}}
							>
								{t('espacio.spread')}
							</button>
						</EnhancedTooltip>
						<DiActionButton name="x" onClick={() => setEspacioOpen(false)} dark={dark} tooltip={t('espacio.close')} iconSize={16} />
					</div>

					<EspacioStage dark={dark} scale={scale} pictures={pictures} held={held} onHeld={setHeld} formatPosition={formatPosition} />

					<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 18, flexShrink: 0, padding: '0 4px', width: STAGE.w * scale, boxSizing: 'border-box' }}>
						<span style={small}>{t('espacio.back')}</span>
						<span aria-live="polite" style={{ ...small, color: held !== null ? text : muted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{readout}</span>
						<span style={small}>{t('espacio.front')}</span>
					</div>
				</div>
			</DiPanel>
		</div>
	);
}
