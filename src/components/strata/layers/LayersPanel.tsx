import React, { useRef } from 'react';
import { useStrata } from '../StrataContext';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../../../constants/layers';
import { analytics } from '../../../analytics/analytics';
import { DiPill, DiActionButton } from '../../../design-system';
import { lazyPanel } from '../lazyPanel';
import { LayerDotsRail } from './LayerDotsRail';
import { LayersDiscoveryTooltip } from './LayersDiscoveryTooltip';
import { useLayersDiscoveryTooltip } from '../../../hooks/useLayersDiscoveryTooltip';
import { useMergeLayerDown } from '../../../hooks/useMergeLayerDown';
import { canAddImage } from '../../../state/images';
import { AdjustImageButton, ImportImageButton } from './ImportImageButton';
import { setEspacioOpen, useEspacioOpen } from '../../../hooks/useEspacioOpen';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';

const FrameList = lazyPanel(() => import('./FrameList').then(m => m.FrameList));

const HSep = ({ dark }: { dark: boolean }) => (
	<div style={{
		width: 22,
		height: 1,
		backgroundColor: dk(dark, T.border, T.borderDark),
		alignSelf: 'center',
		flexShrink: 0,
	}} />
);

export function LayersPanel() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	// Unfolded, the layer panel is «Espacio» (espacio/EspacioPanel.tsx, mounted by ControlsV2 beside this pill): the
	// same open/closed as CINEMA's window. In animation mode, where layers are frames, it is their list (FrameList).
	const isOpen = useEspacioOpen();
	const anchorRef = useRef<HTMLDivElement>(null);
	const { isOpen: tooltipOpen, dismiss: dismissTooltip } = useLayersDiscoveryTooltip();
	const { canMerge, mergeDown } = useMergeLayerDown();

	if (state.mode !== 'drawing') return null;
	if (state.isUIHidden) return null;

	const isPlaybackLocked = state.isAnimationMode && state.isAnimationPlaying;
	const { totalLayers, currentLayerIndex, hiddenLayers } = state;
	const currentZIndex = currentLayerIndex * -BASE_DEPTH_STEP;
	const activeLayerEmpty = !state.shapes.some(s => s.zIndex === currentZIndex);
	const isCurrentHidden = hiddenLayers.includes(currentLayerIndex);
	const isAtTop = currentLayerIndex >= totalLayers - 1;
	const isAtBottom = currentLayerIndex <= 0;
	const canAdd = totalLayers < MAX_LAYERS;
	const canDelete = totalLayers > 1;
	const canDuplicate = !activeLayerEmpty && totalLayers < MAX_LAYERS;
	const canImport = !isPlaybackLocked && canAddImage(state);
	// The active layer's top picture: the panel's «Remove background and trim» works on it.
	const activeImage = isPlaybackLocked ? undefined : state.shapes.filter(s => s.type === 'image' && s.zIndex === currentZIndex).pop()?.id;

	const mutedColor = dk(dark, T.muted, T.textDarkMuted) as string;

	return (
		<>
		<div ref={anchorRef} style={{ position: 'absolute', top: '50%', right: 12, transform: 'translateY(-50%)', zIndex: 50, display: 'flex', flexDirection: 'row', gap: 6, alignItems: 'center', opacity: isPlaybackLocked ? 0.3 : undefined, pointerEvents: isPlaybackLocked ? 'none' : undefined }}>
			<DiPill
				dark={dark}
				padding="8px 0"
				gap={2}
				style={{ flexDirection: 'column', width: 40, height: 'auto' } as React.CSSProperties}
			>
				<div style={{
					display: 'flex',
					alignItems: 'baseline',
					justifyContent: 'center',
					padding: '4px 0',
					flexShrink: 0,
				}}>
					<span style={{
						fontFamily: TYPE.numericValue.family,
						fontSize: 11,
						fontWeight: 500,
						color: T.purple,
						letterSpacing: '0.3px',
					}}>
						{currentLayerIndex + 1}
					</span>
					<span style={{
						fontFamily: TYPE.numericValue.family,
						fontSize: 11,
						fontWeight: 400,
						color: mutedColor,
						letterSpacing: '0.3px',
					}}>
						/{totalLayers}
					</span>
				</div>
				<HSep dark={dark} />
				{/* Chevron expand — top position. It points at where the panel goes. */}
				<DiActionButton name={isOpen ? 'chevron-right' : 'chevron-left'}
					onClick={() => setEspacioOpen(!isOpen)}
					dark={dark} active={isOpen}
					tooltip={t(isOpen ? 'layers.panel.collapse' : 'layers.panel.expand')} disabled={isPlaybackLocked} />
				<HSep dark={dark} />
				<DiActionButton
					name={isCurrentHidden ? 'eye-off' : 'eye'}
					onClick={() => dispatch({ type: 'TOGGLE_LAYER_VISIBILITY', payload: currentLayerIndex })}
					dark={dark}
					active={isCurrentHidden}
					tooltip={t(isCurrentHidden ? 'layers.action.show' : 'layers.action.hide')}
					disabled={isPlaybackLocked}
				/>
				<DiActionButton name="duplicate"
					onClick={() => dispatch({ type: 'DUPLICATE_LAYER', payload: currentLayerIndex })}
					dark={dark} tooltip={t('layers.action.duplicate')} disabled={isPlaybackLocked || !canDuplicate} />
				<DiActionButton name="merge-down"
					onClick={mergeDown}
					dark={dark} tooltip={t('layers.action.mergeDown')} shortcut="Shift+M" disabled={isPlaybackLocked || !canMerge} />
				<DiActionButton name="trash"
					onClick={() => dispatch({ type: 'DELETE_CURRENT_LAYER' })}
					dark={dark} tooltip={t('layers.action.delete')} disabled={isPlaybackLocked || !canDelete} danger={true} />
				<HSep dark={dark} />
				<DiActionButton name="arrow-up"
					onClick={() => dispatch({ type: 'REORDER_LAYERS', payload: { fromIndex: currentLayerIndex, toIndex: currentLayerIndex + 1 } })}
					dark={dark} tooltip={t('layers.action.moveUp')} disabled={isPlaybackLocked || isAtTop} />
				<DiActionButton name="arrow-down"
					onClick={() => dispatch({ type: 'REORDER_LAYERS', payload: { fromIndex: currentLayerIndex, toIndex: currentLayerIndex - 1 } })}
					dark={dark} tooltip={t('layers.action.moveDown')} disabled={isPlaybackLocked || isAtBottom} />
				<HSep dark={dark} />
				<DiActionButton name="plus"
					onClick={() => { dispatch({ type: 'ADD_LAYER' }); analytics.layerAdded(totalLayers + 1); }}
					dark={dark} tooltip={t('layers.action.add')} disabled={isPlaybackLocked || !canAdd} />
				<ImportImageButton dark={dark} disabled={!canImport} />
				<AdjustImageButton dark={dark} shapeId={activeImage} />
			</DiPill>
			{/* The dots are the folded panel's quick view of the layers: with the window or the list open it shows them, and takes their room. */}
			{!isOpen && <LayerDotsRail inline />}
		</div>
		{isOpen && state.isAnimationMode && <FrameList />}
		<LayersDiscoveryTooltip anchorRef={anchorRef} open={tooltipOpen} dark={dark} onDismiss={dismissTooltip} />
		</>
	);
}
