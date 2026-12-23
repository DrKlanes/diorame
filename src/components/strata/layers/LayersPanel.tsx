import React, { useRef } from 'react';
import {
	DndContext,
	DragEndEvent,
	PointerSensor,
	useSensor,
	useSensors,
	closestCenter,
} from '@dnd-kit/core';
import {
	SortableContext,
	verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useStrata } from '../StrataContext';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../../../constants/layers';
import { analytics } from '../../../analytics/analytics';
import { DiPill, DiPanel, DiActionButton } from '../../../design-system';
import { LayerRow } from './LayerRow';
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
	// same open/closed as CINEMA's window. The list below is what it unfolds into in animation mode, where layers are
	// frames and have no depth to stand in.
	const isOpen = useEspacioOpen();
	const isExpanded = isOpen && state.isAnimationMode;
	const showsEspacio = isOpen && !state.isAnimationMode;
	const anchorRef = useRef<HTMLDivElement>(null);
	const { isOpen: tooltipOpen, dismiss: dismissTooltip } = useLayersDiscoveryTooltip();
	const { canMerge, mergeDown } = useMergeLayerDown();

	// dnd-kit sensors — distance:5 avoids drag activation on short clicks
	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: 5 },
		})
	);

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

	const toggle = setEspacioOpen;

	const mutedColor = dk(dark, T.muted, T.textDarkMuted) as string;
	const borderColor = dk(dark, T.border, T.borderDark) as string;

	if (!isExpanded) {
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
							fontFamily: TYPE.sora,
							fontSize: 11,
							fontWeight: 500,
							color: T.purple,
							letterSpacing: '0.3px',
						}}>
							{currentLayerIndex + 1}
						</span>
						<span style={{
							fontFamily: TYPE.sora,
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
					<DiActionButton name={showsEspacio ? 'chevron-right' : 'chevron-left'}
						onClick={() => toggle(!showsEspacio)}
						dark={dark} active={showsEspacio}
						tooltip={t(showsEspacio ? 'layers.panel.collapse' : 'layers.panel.expand')} disabled={isPlaybackLocked} />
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
				{/* The dots are the folded panel's quick view of the layers: with the window open it shows them, and takes their room. */}
				{!showsEspacio && <LayerDotsRail inline />}
			</div>
			<LayersDiscoveryTooltip anchorRef={anchorRef} open={tooltipOpen} dark={dark} onDismiss={dismissTooltip} />
			</>
		);
	}

	// Content-keyed layer descriptors for framer-motion FLIP animation
	const layerDescriptors = Array.from({ length: totalLayers }, (_, i) => {
		const zIdx = i * -BASE_DEPTH_STEP;
		const firstShape = state.shapes.find(s => s.zIndex === zIdx);
		return {
			slotIndex: i,
			contentKey: firstShape ? firstShape.id : `empty-${i}`,
		};
	}).sort((a, b) => b.slotIndex - a.slotIndex);

	const handleDragEnd = (event: DragEndEvent) => {
		const { active, over } = event;
		if (!over || active.id === over.id) return;

		const fromSlot = layerDescriptors.find(d => d.contentKey === active.id);
		const toSlot = layerDescriptors.find(d => d.contentKey === over.id);
		if (!fromSlot || !toSlot) return;

		dispatch({
			type: 'MOVE_LAYER_TO',
			payload: { fromIndex: fromSlot.slotIndex, toIndex: toSlot.slotIndex },
		});
	};

	return (
		<>
		<div ref={anchorRef} style={{ position: 'absolute', top: '50%', right: 12, transform: 'translateY(-50%)', zIndex: 50, display: 'flex', flexDirection: 'row', gap: 6, alignItems: 'center', opacity: isPlaybackLocked ? 0.3 : undefined, pointerEvents: isPlaybackLocked ? 'none' : undefined }}>
			<DiPanel dark={dark} width={220} radius={20} padding="10px" style={{ maxHeight: 'calc(var(--app-h, 100vh) - 420px)', overflow: 'hidden' }}>
				{/* Header — chevron-right always top right */}
				<div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
					<span style={{
						fontFamily: TYPE.panelHeader.family,
						fontWeight: TYPE.panelHeader.weight,
						fontSize: TYPE.panelHeader.size,
						letterSpacing: TYPE.panelHeader.letterSpacing,
						textTransform: TYPE.panelHeader.textTransform,
						color: dk(dark, T.dark, T.textDark),
						flexGrow: 1,
					}}>
						{t('layers.panel.header')}
					</span>
					<span style={{
						fontFamily: TYPE.numericValue.family,
						fontWeight: TYPE.numericValue.weight,
						fontSize: TYPE.numericValue.size,
						color: mutedColor,
					}}>
						{totalLayers}/10
					</span>
					<ImportImageButton dark={dark} disabled={!canImport} />
					<DiActionButton name="plus"
						onClick={() => { dispatch({ type: 'ADD_LAYER' }); analytics.layerAdded(totalLayers + 1); }}
						dark={dark} tooltip={t('layers.action.add')} disabled={isPlaybackLocked || !canAdd} />
					<DiActionButton name="chevron-right"
						onClick={() => toggle(false)}
						dark={dark} tooltip={t('layers.panel.collapse')} disabled={isPlaybackLocked} />
				</div>

				{/* Z-axis + Layer list */}
				<div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
					{/* Near circle — camera end */}
					<div style={{
						width: 10,
						height: 10,
						borderRadius: '50%',
						backgroundColor: borderColor,
						marginLeft: -4,
						marginBottom: 3,
						flexShrink: 0,
					}} />
					<div
						className="di-panel-scroll"
						role="listbox"
						aria-label={t('layers.panel.header')}
						// ArrowUp/Down move focus between rows; Enter/Space (handled per-row in
						// LayerRow) selects. Deliberately NOT "selection follows focus" — arrowing
						// through the list without pressing anything does not change the active
						// layer, matching DiSelectorPopover's existing arrow/Enter split rather
						// than inventing a second navigation model in the same codebase.
						onKeyDown={(e) => {
							if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
							const rows = Array.from(
								e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'),
							);
							const idx = rows.indexOf(document.activeElement as HTMLElement);
							if (idx === -1) return;
							e.preventDefault();
							const nextIdx = e.key === 'ArrowDown'
								? Math.min(idx + 1, rows.length - 1)
								: Math.max(idx - 1, 0);
							rows[nextIdx]?.focus();
						}}
						style={{
							display: 'flex',
							flexDirection: 'column',
							gap: 1,
							borderLeft: `1px solid ${borderColor}`,
							paddingLeft: 6,
							// 584 = the panel's 420 plus everything in it but this list (header, the two rows under it, gaps).
							maxHeight: 'calc(var(--app-h, 100vh) - 584px)',
							overflowY: 'auto',
						}}>
						<DndContext
							sensors={sensors}
							collisionDetection={closestCenter}
							onDragEnd={handleDragEnd}
						>
							<SortableContext
								items={layerDescriptors.map(d => d.contentKey)}
								strategy={verticalListSortingStrategy}
							>
								{layerDescriptors.map(({ slotIndex, contentKey }) => (
									<LayerRow key={contentKey} sortableId={contentKey} index={slotIndex} dark={dark} />
								))}
							</SortableContext>
						</DndContext>
					</div>
					{/* Far circle — depth end */}
					<div style={{
						width: 5,
						height: 5,
						borderRadius: '50%',
						backgroundColor: borderColor,
						marginLeft: -2,
						marginTop: 3,
						flexShrink: 0,
					}} />
				</div>

				<div style={{
					display: 'flex',
					gap: 2,
					justifyContent: 'flex-end',
					flexShrink: 0,
				}}>
					<AdjustImageButton dark={dark} shapeId={activeImage} />
					<DiActionButton name="duplicate"
						onClick={() => dispatch({ type: 'DUPLICATE_LAYER', payload: currentLayerIndex })}
						dark={dark} tooltip={t('layers.action.duplicate')} disabled={isPlaybackLocked || !canDuplicate} />
					<DiActionButton name="merge-down"
						onClick={mergeDown}
						dark={dark} tooltip={t('layers.action.mergeDown')} shortcut="Shift+M" disabled={isPlaybackLocked || !canMerge} />
					<DiActionButton name="arrow-up"
						onClick={() => dispatch({ type: 'REORDER_LAYERS', payload: { fromIndex: currentLayerIndex, toIndex: currentLayerIndex + 1 } })}
						dark={dark} tooltip={t('layers.action.moveUp')} disabled={isPlaybackLocked || isAtTop} />
					<DiActionButton name="arrow-down"
						onClick={() => dispatch({ type: 'REORDER_LAYERS', payload: { fromIndex: currentLayerIndex, toIndex: currentLayerIndex - 1 } })}
						dark={dark} tooltip={t('layers.action.moveDown')} disabled={isPlaybackLocked || isAtBottom} />
					<DiActionButton name="trash"
						onClick={() => dispatch({ type: 'DELETE_CURRENT_LAYER' })}
						dark={dark} tooltip={t('layers.action.delete')} disabled={isPlaybackLocked || !canDelete} danger={true} />
				</div>
			</DiPanel>
			<LayerDotsRail inline />
		</div>
		<LayersDiscoveryTooltip anchorRef={anchorRef} open={tooltipOpen} dark={dark} onDismiss={dismissTooltip} />
		</>
	);
}
