import React, { useLayoutEffect, useRef, useState } from 'react';
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useStrata } from '../StrataContext';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../../../constants/layers';
import { DiPanel, DiActionButton } from '../../../design-system';
import { LayerRow } from './LayerRow';
import { setEspacioOpen } from '../../../hooks/useEspacioOpen';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { useLayerThumbs } from '../../../hooks/useLayerThumbs';
import { usePaletteHeight } from '../../../hooks/usePaletteHeight';
import { getAnimationFrames } from '../../../utils/animationFrames';
import { useIsAnimationBarStacked } from '../../../hooks/useTopBarRoom';
import { bandDrop, rightPanelInsets, LAYER_PILL } from '../../../utils/panelLayout';
import { T, TYPE, SPACE, RADIUS, dk } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';

// The frames of the animation, in DRAW: what the layer panel unfolds into while the layers are frames. Here they are put
// in TIME (the first at the bottom; drag a row to change the order); «Espacio», in CINEMA, puts them in depth. It is the
// sister of that window: the same place beside the layer pill, which stays with its buttons, the same header, the same
// numbers and the same pictures.

export function FrameList() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	const isStandalone = useIsStandalone();
	const pictures = useLayerThumbs();
	const insets = rightPanelInsets(usePaletteHeight(true), isStandalone, useIsAnimationBarStacked());
	const { totalLayers } = state;
	const frames = getAnimationFrames(state);
	const isPlaying = state.isAnimationPlaying;

	// distance: a short click on the handle is not a drag
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

	const bandRef = useRef<HTMLDivElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const [drop, setDrop] = useState(0);
	useLayoutEffect(() => {
		const band = bandRef.current, panel = panelRef.current;
		if (!band || !panel) return;
		const measure = () => setDrop(bandDrop(band, panel.offsetHeight));
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(band);
		observer.observe(panel);
		return () => observer.disconnect();
	}, []);

	// Keyed by content, so that a row travels with its drawing when the order changes.
	const rows = Array.from({ length: totalLayers }, (_, i) => {
		const first = state.shapes.find(s => s.zIndex === i * -BASE_DEPTH_STEP);
		return { slotIndex: i, contentKey: first ? first.id : `empty-${i}` };
	}).sort((a, b) => b.slotIndex - a.slotIndex);

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		if (!over || active.id === over.id) return;
		const from = rows.find(r => r.contentKey === active.id);
		const to = rows.find(r => r.contentKey === over.id);
		if (!from || !to) return;
		dispatch({ type: 'MOVE_LAYER_TO', payload: { fromIndex: from.slotIndex, toIndex: to.slotIndex } });
	};

	// ArrowUp/Down move focus between rows; Enter/Space (handled per row in LayerRow) selects. Deliberately NOT
	// "selection follows focus": arrowing through the list does not change the active layer.
	const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
		const options = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'));
		const idx = options.indexOf(document.activeElement as HTMLElement);
		if (idx === -1) return;
		e.preventDefault();
		options[e.key === 'ArrowDown' ? Math.min(idx + 1, options.length - 1) : Math.max(idx - 1, 0)]?.focus();
	};

	return (
		<div ref={bandRef} style={{
			position: 'absolute', top: insets.top, bottom: insets.bottom, right: SPACE.edge + LAYER_PILL.width + LAYER_PILL.gap,
			zIndex: 50, display: 'flex', alignItems: 'flex-start', pointerEvents: 'none', opacity: isPlaying ? 0.3 : undefined,
		}}>
			<div ref={panelRef} style={{ display: 'flex', maxHeight: '100%', marginTop: drop }}>
				<DiPanel dark={dark} width={264} radius={RADIUS.panel} padding="12px" style={{ pointerEvents: state.isDrawing || isPlaying ? 'none' : 'auto', gap: 8 }}>
					<div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 30, flexShrink: 0 }}>
						<span style={{
							fontFamily: TYPE.panelHeader.family,
							fontWeight: TYPE.panelHeader.weight,
							fontSize: TYPE.panelHeader.size,
							letterSpacing: TYPE.panelHeader.letterSpacing,
							textTransform: TYPE.panelHeader.textTransform,
							color: dk(dark, T.dark, T.textDark),
							flexGrow: 1,
							paddingLeft: 4,
						}}>
							{t('layers.frames.title')}
						</span>
						<span style={{
							fontFamily: TYPE.numericValue.family,
							fontWeight: TYPE.numericValue.weight,
							fontSize: TYPE.numericValue.size,
							color: dk(dark, T.muted, T.textDarkMuted),
						}}>
							{totalLayers}/{MAX_LAYERS}
						</span>
						<DiActionButton name="x" onClick={() => setEspacioOpen(false)} dark={dark} tooltip={t('layers.frames.close')} iconSize={16} />
					</div>
					<div
						className="di-panel-scroll"
						role="listbox"
						aria-label={t('layers.frames.title')}
						onKeyDown={handleKeyDown}
						style={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, overflowY: 'auto' }}
					>
						<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
							<SortableContext items={rows.map(r => r.contentKey)} strategy={verticalListSortingStrategy}>
								{rows.map(({ slotIndex, contentKey }) => (
									<LayerRow
										key={contentKey}
										sortableId={contentKey}
										index={slotIndex}
										dark={dark}
										frame={frames.indexOf(slotIndex)}
										picture={pictures.thumbs[slotIndex]}
										aspect={pictures.aspect}
									/>
								))}
							</SortableContext>
						</DndContext>
					</div>
				</DiPanel>
			</div>
		</div>
	);
}
