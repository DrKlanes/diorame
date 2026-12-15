import React, { useEffect, useRef, useState } from 'react';
import { useStrata } from '../StrataContext';
import { DiActionButton, DiSegmentControl, T, TYPE, dk } from '../../../design-system';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { DiSelectorPopover } from '../popovers/DiSelectorPopover';
import { DiSelectorOption } from '../popovers/DiSelectorOption';
import { fitFormat, newFormat, reshapeFormat, toFramePlane, visibleWorldRect } from '../../../utils/formatFrame';
import type { FormatOrientation, FormatType } from '../../../types/strataTypes';
import { flatViewCamera } from '../../../utils/flatView';
import { formatGateApplies, frameViewOf, gateStage } from '../../../utils/formatGate';
import { FormatFrameEditor } from './FormatFrameEditor';
import { ViewerGuideOverlay } from './ViewerGuideOverlay';
import { setViewerGuide, useViewerGuide } from '../../../utils/viewerGuidePref';

type Choice = FormatType | 'free';

/**
 * FormatPill — DRAW format guide (v3.25.5): button in the bottom-left ViewPills + its menu.
 * Libre (no frame) · A · 16:9 · 4:3 · 4:5 · 1:1, orientation, «Ajustar a la vista» (re-places the frame at ~88 % of
 * what is on screen) and «Quitar». A new frame is fitted to the current view; changing type or orientation keeps
 * the centre and is sized for the current view. Every change is a SET_FORMAT (view state, dirties the project, never in undo).
 * «Ajustar con tiradores» (v3.29.0) opens FormatFrameEditor: handles on the frame, ratio kept or free («Personalizado»),
 * each drag one undo step (COMMIT_FORMAT_EDIT). The edit ends with «Listo», Enter / Esc, removing the frame or leaving
 * the mode (the pill unmounts).
 * In CINEMA's 3D presets the frame is the canvas gate (utils/formatGate.ts). v3.29.10 offered only proportion,
 * orientation and «Quitar»; since v3.29.17 the gate sits where DRAW draws the frame, so the whole menu works as in DRAW.
 */
export function FormatPill() {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState(false);
	const guide = useViewerGuide();
	const anchorRef = useRef<HTMLDivElement>(null);
	const format = state.format;

	// The view in the frame's plane (layer 0's, v3.25.28): a new frame fills ~88 % of what is on screen from any layer.
	// In the 3D presets the canvas is the gate, not the screen: the view is the stage it sits in (v3.29.17).
	const view = () => {
		const stage = formatGateApplies(state) ? gateStage() : null;
		const vw = stage ? stage.width : state.viewportSize.w;
		const vh = stage ? stage.height : state.viewportSize.h;
		const fv = frameViewOf(state); // in Plana, DRAW's view it keeps (v3.29.22)
		return toFramePlane(visibleWorldRect(fv.zoom, fv.pan, vw, vh),
			state.mode === 'cinematic' ? flatViewCamera(state).z : state.camera.z, state.isAnimationMode); // CINEMA: DRAW's camera (flat view v3.26.77, 3D v3.29.10)
	};
	const orientation: FormatOrientation = format?.orientation ?? 'landscape';
	useEffect(() => { if (!format) setEditing(false); }, [format]);

	const choose = (choice: Choice) => {
		if (choice === 'free') { if (format) dispatch({ type: 'SET_FORMAT', payload: null }); return; }
		if (format?.type === choice || choice === 'custom') return;
		dispatch({ type: 'SET_FORMAT', payload: format ? reshapeFormat(format, choice, orientation, view()) : newFormat(choice, orientation, view()) });
	};

	const orient = (o: FormatOrientation) => {
		if (format && format.type !== 'custom' && format.orientation !== o) dispatch({ type: 'SET_FORMAT', payload: reshapeFormat(format, format.type, o, view()) });
	};

	const hasOrientation = !!format && (format.type === 'A' || format.type === '16:9' || format.type === '4:3');

	return (
		<>
			<div ref={anchorRef}>
				<DiActionButton
					name="format-frame"
					onClick={() => setOpen(v => !v)}
					dark={dark}
					active={!!format || open || editing}
					activeStyle="wash"
					tooltip={t('viewport.format.tooltip')}
				/>
			</div>
			{/* key: the rows change with the frame, and the popover measures its height only when it opens —
			    remounting re-measures it, so it never grows below the screen edge. */}
			<DiSelectorPopover key={`${!!format}-${hasOrientation}-${state.mode}`} anchorRef={anchorRef} open={open} onClose={() => setOpen(false)} dark={dark} placement="top" align="start">
				<Header label={t('viewport.format.header')} dark={dark} />
				<div style={{ padding: '2px 10px 6px' }}>
					<DiSegmentControl<Choice>
						options={[
							{ value: 'free', label: t('viewport.format.free') },
							{ value: 'A', label: 'A', tooltip: t('viewport.format.aTooltip') },
							{ value: '16:9', label: '16:9' },
							{ value: '4:3', label: '4:3', tooltip: t('viewport.format.fourThreeTooltip') },
							{ value: '4:5', label: '4:5' },
							{ value: '1:1', label: '1:1' },
							// Only while the frame is one: it is made with the free handles, not chosen here.
							...(format?.type === 'custom' ? [{ value: 'custom' as const, label: t('viewport.format.custom') }] : []),
						]}
						value={format?.type ?? 'free'}
						onChange={choose}
						dark={dark}
						small
					/>
				</div>
				{hasOrientation && (
					<>
						<Header label={t('viewport.format.orientation')} dark={dark} />
						<div style={{ padding: '2px 10px 6px' }}>
							<DiSegmentControl<FormatOrientation>
								options={[
									{ value: 'portrait', label: t('viewport.format.portrait') },
									{ value: 'landscape', label: t('viewport.format.landscape') },
								]}
								value={format.orientation}
								onChange={orient}
								dark={dark}
								small
							/>
						</div>
					</>
				)}
				{format && (
					<>
						<DiSelectorOption
							title={t('viewport.format.fitToView')}
							description={t('viewport.format.fitToViewDesc')}
							onSelect={() => dispatch({ type: 'SET_FORMAT', payload: fitFormat(format, view()) })}
						/>
						<DiSelectorOption
							title={t('viewport.format.handles')}
							description={t('viewport.format.handlesDesc')}
							onSelect={() => { setOpen(false); setEditing(true); }}
						/>
						{/* «Guía del visor» (v3.31.21): DRAW only, where the layers are drawn */}
						{state.mode === 'drawing' && (
							<DiSelectorOption
								title={t(guide ? 'viewport.format.viewerGuideHide' : 'viewport.format.viewerGuide')}
								description={t('viewport.format.viewerGuideDesc')}
								onSelect={() => setViewerGuide(!guide)}
							/>
						)}
					</>
				)}
				{format && (
					<>
						<DiSelectorOption
							title={t('viewport.format.remove')}
							onSelect={() => dispatch({ type: 'SET_FORMAT', payload: null })}
						/>
					</>
				)}
			</DiSelectorPopover>
			{guide && format && <ViewerGuideOverlay dark={dark} />}
			{editing && format && <FormatFrameEditor dark={dark} anchorRef={anchorRef} onDone={() => setEditing(false)} />}
		</>
	);
}

function Header({ label, dark }: { label: string; dark: boolean }) {
	return (
		<div style={{
			padding: '6px 10px 2px',
			fontFamily: TYPE.panelHeader.family,
			fontSize: TYPE.panelHeader.size,
			fontWeight: TYPE.panelHeader.weight,
			letterSpacing: TYPE.panelHeader.letterSpacing,
			textTransform: TYPE.panelHeader.textTransform,
			color: dk(dark, T.muted, T.textDarkMuted) as string,
			userSelect: 'none',
		}}>
			{label}
		</div>
	);
}
