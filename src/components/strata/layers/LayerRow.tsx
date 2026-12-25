import React from 'react';
import { motion } from 'framer-motion';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useStrata } from '../StrataContext';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { Ico } from '../../../design-system';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { SHEET_ASPECT } from '../../../utils/espacioGeometry';
import { KindMark, LayerNumber, colourKind } from '../espacio/EspacioMarks';
import { SheetPicture } from '../espacio/SheetPicture';
import { LayerGlow } from './LayerGlow';

interface LayerRowProps {
	index: number;
	dark: boolean;
	sortableId: string;
	/** The frame it is, from 0; -1: not a frame (pinned, hidden or empty). */
	frame: number;
	picture: HTMLCanvasElement | null;
	/** width / height of the pictures. */
	aspect: number;
}

/** The box a row's picture fits in. */
const PICTURE = { w: 40, h: 28 } as const;
const markButton: React.CSSProperties = {
	width: 24,
	height: 28,
	border: 'none',
	background: 'transparent',
	cursor: 'pointer',
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	padding: 0,
	borderRadius: 4,
	flexShrink: 0,
};

const SPRING = { type: 'spring' as const, stiffness: 500, damping: 35, mass: 0.8 };

/** A row of the frame list (FrameList): the layer's number, its picture, the frame it is, its eye and its pin. */
export function LayerRow({ index, dark, sortableId, frame, picture, aspect }: LayerRowProps) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();

	const {
		attributes,
		listeners,
		setNodeRef,
		setActivatorNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: sortableId });

	const zIndex = index * -BASE_DEPTH_STEP;
	const isEmpty = !state.shapes.some(s => s.zIndex === zIndex && !s.isEraser);
	const isActive = index === state.currentLayerIndex;
	const isHidden = state.hiddenLayers.includes(index);
	const isLocked3D = state.locked3DLayers.includes(index);

	const isFrame = frame !== -1;
	// What a layer that is not a frame is, said in the frame's place; its help says why.
	const label = isFrame ? t('layers.row.frame', { n: frame + 1 })
		: t(isEmpty ? 'layers.row.empty' : isHidden ? 'layers.row.hidden' : 'layers.row.background');
	const reason = isFrame || isEmpty ? undefined : t(isHidden ? 'layers.row.frame.hidden' : 'layers.row.frame.pinned');

	const kind = colourKind(state, index, !isEmpty);
	const a = Math.min(SHEET_ASPECT.max, Math.max(SHEET_ASPECT.min, aspect));
	const h = Math.min(PICTURE.h, Math.round(PICTURE.w / a)), w = Math.round(h * a);

	const textColor = dk(dark, T.dark, T.textDark) as string;
	const mutedColor = dk(dark, T.muted, T.textDarkMuted) as string;
	const line = dk(dark, T.border, T.borderDark) as string;
	const pinLabel = t(isLocked3D ? 'layers.action.unpin.anim' : 'layers.action.pin.anim');
	const eyeLabel = t(isHidden ? 'layers.action.show' : 'layers.action.hide');

	const selectThisLayer = () => {
		if (isDragging) return;
		dispatch({ type: 'SET_CURRENT_LAYER', payload: index });
	};

	// Enter/Space select the layer, mirroring DiSelectorOption's handleKeyDown. Reachable
	// because the row is focusable (tabIndex/role below).
	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			// preventDefault alone does not stop the event reaching the window-level
			// shortcut listener — see the identical note in DiSelectorOption.tsx, the
			// precedent this mirrors. Space bubbling out would pan the canvas instead of
			// selecting the layer.
			e.stopPropagation();
			selectThisLayer();
		}
	};

	return (
		<motion.div
			ref={setNodeRef}
			layout={!isDragging}
			transition={SPRING}
			{...attributes}
			// AFTER {...attributes}, not before: dnd-kit's useSortable defaults it to
			// role="button" tabIndex={0} (verified in @dnd-kit/core's source — the row was
			// already Tab-reachable before this change, just as the wrong role and with no
			// keydown handling and no visible ring). Spread order is what decides which
			// value wins in JSX, so ours has to come last to actually take effect instead
			// of silently losing to dnd-kit's.
			onClick={!isDragging ? selectThisLayer : undefined}
			onKeyDown={handleKeyDown}
			role="option"
			aria-selected={isActive}
			aria-label={`${t('layers.row.name', { n: index + 1 })}, ${label}`}
			tabIndex={0}
			className="di-layer-row"
			style={{
				width: '100%',
				height: 34,
				padding: '0 4px',
				background: isActive ? dk(dark, T.purple10, T.purple20) : 'transparent',
				border: 'none',
				borderRadius: RADIUS.iconBtn,
				cursor: 'pointer',
				display: 'flex',
				alignItems: 'center',
				gap: 8,
				opacity: isDragging ? 0.5 : (isHidden ? 0.5 : 1),
				boxSizing: 'border-box',
				flexShrink: 0,
				transform: CSS.Transform.toString(transform),
				transition: isDragging ? transition : undefined,
				zIndex: isDragging ? 10 : undefined,
				position: 'relative',
			}}
		>
			<LayerGlow layer={index} radius={RADIUS.iconBtn} width={2} inside />
			{/* Drag handle — only this element initiates drag */}
			<span
				ref={setActivatorNodeRef}
				{...listeners}
				onClick={(e) => e.stopPropagation()}
				style={{
					display: 'flex',
					alignItems: 'center',
					padding: '8px 0',
					marginRight: -4,
					cursor: isDragging ? 'grabbing' : 'grab',
					opacity: 0.4,
					flexShrink: 0,
					touchAction: 'none',
				}}
			>
				<Ico name="drag" size={14} color={mutedColor} />
			</span>

			<span style={{ position: 'relative', flexShrink: 0 }}>
				<LayerNumber dark={dark} n={index + 1} active={isActive} hidden={isHidden} />
				{kind && <KindMark dark={dark} name={t(`palette.segment.${kind}`)} style={{ left: 14, top: -5 }} />}
			</span>

			<span style={{ width: PICTURE.w, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
				<span style={{
					width: w,
					height: h,
					borderRadius: 3,
					overflow: 'hidden',
					backgroundColor: dk(dark, 'rgba(120,120,120,0.08)', 'rgba(255,255,255,0.07)'),
					outline: isActive ? `1.5px solid ${T.purple}` : `1px ${isEmpty ? 'dashed' : 'solid'} ${line}`,
					outlineOffset: -1,
				}}>
					{picture && <SheetPicture source={picture} w={w} h={h} />}
				</span>
			</span>

			<span title={reason} style={{
				fontFamily: TYPE.controlLabel.family,
				fontWeight: isActive ? 600 : TYPE.controlLabel.weight,
				fontSize: TYPE.controlLabel.size,
				color: !isFrame ? mutedColor : isActive ? T.purple : textColor,
				flex: 1,
				minWidth: 0,
				textAlign: 'left',
				whiteSpace: 'nowrap',
			}}>
				{label}
			</span>

			<div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
				<button
					title={eyeLabel}
					aria-label={eyeLabel}
					onClick={e => { e.stopPropagation(); dispatch({ type: 'TOGGLE_LAYER_VISIBILITY', payload: index }); }}
					// Immediate action — no focus retention. See DiActionButton.
					onMouseDown={(e) => e.preventDefault()}
					style={{ ...markButton, opacity: isHidden ? 1 : 0.55 }}
				>
					<Ico name={isHidden ? 'eye-off' : 'eye'} size={13} color={isHidden ? textColor : mutedColor} />
				</button>
				<button
					title={pinLabel}
					aria-label={pinLabel}
					onClick={e => { e.stopPropagation(); dispatch({ type: 'TOGGLE_3D_LOCK', payload: index }); }}
					onMouseDown={(e) => e.preventDefault()}
					style={{ ...markButton, opacity: isLocked3D ? 1 : 0.55 }}
				>
					<Ico name={isLocked3D ? 'pin' : 'pin-off'} size={13} color={isLocked3D ? T.purple : mutedColor} />
				</button>
			</div>
		</motion.div>
	);
}
