import type { ComponentType } from 'react';
import { useTheme } from '../../../design-system/useTheme';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { useStrata } from '../StrataContext';
import { ModeSwitchPill } from './ModeSwitchPill';
import { ThemeTogglePill } from './ThemeTogglePill';
import { AnimationPlayerUI, AnimationRow } from './AnimationPlayerUI';
import { DocumentPill } from './DocumentPill';
import { ExportPill, type ExportPillProps } from './ExportPill';

/**
 * TopBar — three-column grid layout (auto / 1fr / auto).
 *
 * Left  (auto):  DocumentPill — transversal, both modes.
 *                new / open / save / name / info + undo/redo (DRAW only).
 * Center (1fr):  ModeSwitchPill + AnimationPlayerUI.
 * Right  (auto): ExportPill (contextual per mode) + ThemeTogglePill.
 * Second row:    AnimationRow, in animation mode where its controls do not fit in the first.
 *
 * Grid prevents center group from overlapping left/right cells on any screen
 * width, fixing the tablet overlap issue without conditional pill positions.
 */
export function TopBar({ onExportSvg, isBare = false, Modes, Frames }: Pick<ExportPillProps, 'onExportSvg'> & {
	/** Only the middle: the new interface has the rest (newui/bar/). */
	isBare?: boolean;
	/** Its mode switch, once it has arrived. */
	Modes?: ComponentType<{ dark: boolean }>;
	/** And its row of the animation. */
	Frames?: ComponentType<{ dark: boolean }>;
}) {
	const { dark } = useTheme();
	const isStandalone = useIsStandalone();
	const { state } = useStrata();
	const edge = isBare ? 10 : 12;

	return (
		<div style={{
			position: 'absolute',
			top: 0,
			left: 0,
			right: 0,
			padding: edge,
			// In standalone PWA (iOS) the system status strip overlays the content; reserve the
			// top safe-area inset so the DocumentPill clears it. Browser (isStandalone=false) →
			// plain 12px, byte-identical. paddingTop after padding so the longhand wins.
			paddingTop: isStandalone ? `calc(${edge}px + env(safe-area-inset-top, 0px))` : edge,
			display: 'grid',
			gridTemplateColumns: isBare ? '1fr' : 'auto 1fr auto',
			alignItems: 'start',
			gap: 8,
			zIndex: 50,
			pointerEvents: 'none',
		}}>
			{/* Left cell — document operations (transversal) */}
			{!isBare && (
				<div style={{ pointerEvents: 'auto' }}>
					<DocumentPill dark={dark} />
				</div>
			)}

			{/* Center cell — mode switch + animation player */}
			<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, pointerEvents: 'auto', justifySelf: isBare ? 'center' : undefined }}>
				{isBare ? Modes && <Modes dark={dark} /> : <ModeSwitchPill dark={dark} />}
				{!isBare && <AnimationPlayerUI />}
			</div>

			{/* Right cell — export (contextual) + theme toggle */}
			{!isBare && (
				<div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', pointerEvents: 'auto' }}>
					<ExportPill dark={dark} onExportSvg={onExportSvg} />
					<ThemeTogglePill dark={dark} />
				</div>
			)}

			{isBare ? state.isAnimationMode && Frames && <div style={{ pointerEvents: 'auto', justifySelf: 'center' }}><Frames dark={dark} /></div> : <AnimationRow />}
		</div>
	);
}
