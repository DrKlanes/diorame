import { EnhancedTooltip } from '../../ui/enhanced-tooltip';
import { DiActionButton, Ico } from '../../../design-system';
import { T, RADIUS, dk } from '../../../design-system/tokens';
import { useStrata } from '../StrataContext';
import { useTranslation } from '../../../i18n';
import type { BrushMode } from '../../../types/strataTypes';

interface ToolBtnProps {
	name: string;
	onClick: () => void;
	dark: boolean;
	active?: boolean;
	tooltip?: string;
	paletteColor?: string | null;
	showDot?: boolean;
	shortcut?: string;
}

export function ToolBtn({
	name, onClick, dark, active = false, tooltip, paletteColor, showDot = false, shortcut,
}: ToolBtnProps) {
	return (
		<div style={{ position: 'relative', display: 'inline-block' }}>
			<DiActionButton
				name={name}
				onClick={onClick}
				dark={dark}
				active={active}
				activeStyle="solid"
				tooltip={tooltip}
				shortcut={shortcut}
			/>
			{active && showDot && paletteColor && (
				<div style={{
					position: 'absolute',
					top: -3,
					right: -3,
					width: 8,
					height: 8,
					borderRadius: '50%',
					backgroundColor: paletteColor,
					border: `2px solid ${T.purple}`,
					pointerEvents: 'none',
					boxSizing: 'content-box',
				}} />
			)}
		</div>
	);
}

const BRUSH_MODE_ORDER: BrushMode[] = ['ink', 'cleanInk', 'tapered', 'uniform'];
const BRUSH_MODE_ICONS: Record<BrushMode, string> = {
	ink: 'line-ink',
	cleanInk: 'line-ink-clean',
	tapered: 'line-tapered',
	uniform: 'line-uniform',
};
const BRUSH_MODE_NEXT: Record<BrushMode, BrushMode> = {
	ink: 'cleanInk',
	cleanInk: 'tapered',
	tapered: 'uniform',
	uniform: 'ink',
};

interface BrushModeButtonProps { dark: boolean; }

export function BrushModeButton({ dark }: BrushModeButtonProps) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const currentMode = state.brushMode ?? 'tapered';
	const currentIndex = BRUSH_MODE_ORDER.indexOf(currentMode);

	const handleClick = () => {
		dispatch({ type: 'SET_BRUSH_MODE', payload: BRUSH_MODE_NEXT[currentMode] });
	};

	const iconColor = dk(dark, T.purple, T.purpleLight) as string;
	const bgColor = dk(dark, T.purple10, T.purple20);
	const boxShadow = dark ? 'inset 0 0 0 1px rgba(154, 15, 249, 0.35)' : 'none';
	const dotActiveColor = dk(dark, T.purple, T.purpleLight);
	const dotInactiveColor = dk(dark, 'rgba(0,0,0,0.18)', 'rgba(255,255,255,0.22)');

	const title = t('bottombar.draw.lineMode.title', { label: t(`bottombar.draw.lineMode.${currentMode}`) });

	return (
		<EnhancedTooltip content={title} side="top">
			<button
				onClick={handleClick}
				aria-label={title}
				// Immediate action — no focus retention, or the global Space/Enter shortcuts
				// stay disabled afterwards. See DiActionButton.
				onMouseDown={(e) => e.preventDefault()}
				style={{
					width: 30,
					height: 30,
					padding: 0,
					paddingTop: 5,
					paddingBottom: 3,
					borderRadius: RADIUS.iconBtn,
					border: 'none',
					background: bgColor,
					boxShadow,
					cursor: 'pointer',
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'flex-start',
					flexShrink: 0,
				}}
			>
				<Ico name={BRUSH_MODE_ICONS[currentMode]} size={14} color={iconColor} />
				<div style={{ marginTop: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
					{BRUSH_MODE_ORDER.map((mode, i) => (
						<div
							key={mode}
							style={{
								width: 3,
								height: 3,
								borderRadius: '50%',
								backgroundColor: i === currentIndex ? dotActiveColor : dotInactiveColor,
							}}
						/>
					))}
				</div>
			</button>
		</EnhancedTooltip>
	);
}
