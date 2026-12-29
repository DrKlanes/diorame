import { useState } from 'react';
import { Ico } from './Ico';
import { T, TYPE, RADIUS, SIZE, dk } from './tokens';
import { NEW_INTERFACE } from '../utils/newInterface';
import { EnhancedTooltip } from '../components/ui/enhanced-tooltip';

export function DiActionButton({ name, onClick, dark, active, activeStyle = 'wash', iconWeight = 'normal', iconSize = 18, label, labelSize, tooltip, shortcut, disabled = false, danger = false, minWidth, ariaLabel }: {
	name: string;
	onClick: () => void;
	dark: boolean;
	active?: boolean;
	/** In the new interface what is on is always solid. */
	activeStyle?: 'wash' | 'solid';
	iconWeight?: 'normal' | 'secondary';
	iconSize?: number;
	label?: string;
	labelSize?: number;
	tooltip?: string;
	shortcut?: string;
	disabled?: boolean;
	danger?: boolean;
	minWidth?: number;
	ariaLabel?: string;
}) {
	const [hov, setHov] = useState(false);
	const isSolid = NEW_INTERFACE || activeStyle === 'solid';
	const activeBg = isSolid
		? T.purple
		: dk(dark, T.purple10, T.purple20);
	const iconColor = danger
		? dk(dark, T.danger, T.dangerDark) as string
		: active
			? (isSolid ? T.onPurple : dk(dark, T.purple, T.purpleLight))
			: (iconWeight === 'secondary'
				? (dk(dark, T.muted, T.textDarkMuted) as string)
				: (dk(dark, T.dark, T.textDark) as string)
			);
	const bg = active
		? activeBg
		: hov
			? dk(dark, 'rgba(0,0,0,0.04)', 'rgba(255,255,255,0.07)')
			: 'transparent';
	const boxShadow = (active && !isSolid && dark)
		? 'inset 0 0 0 1px rgba(154, 15, 249, 0.35)'
		: 'none';
	const btn = (
		<button
			onClick={disabled ? undefined : onClick}
			// An icon alone says nothing to a screen reader: its tooltip is its name. A toggle also says whether it is on.
			aria-label={ariaLabel ?? (label ? undefined : tooltip)}
			aria-pressed={active}
			aria-disabled={disabled || undefined}
			// An immediate-action button must not keep the DOM focus after its click.
			// Keeping it makes the global shortcut guard (useKeyboardShortcuts) stand
			// down for Space and Enter for as long as the button stays focused — which
			// is forever — so Space-to-pan would die the moment you pick a tool.
			// preventDefault on mousedown stops the focus being taken in
			// the first place: it does NOT touch the keyboard route, so Tab still
			// reaches this button and Space still activates it. Do not "simplify" this
			// away, and do not swap it for blur(): blur fires after the fact and dumps
			// focus on <body>.
			onMouseDown={(e) => e.preventDefault()}
			onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHov(true); }}
			onPointerLeave={() => setHov(false)}
			style={{
				width: label ? 'auto' : SIZE.key,
				minWidth: minWidth,
				height: SIZE.key,
				padding: label ? '0 10px' : 0,
				gap: label ? 6 : 0,
				justifyContent: label && minWidth ? 'flex-start' : 'center',
				borderRadius: RADIUS.iconBtn,
				border: 'none',
				background: bg,
				boxShadow,
				cursor: 'pointer',
				display: 'flex',
				alignItems: 'center',
				transition: 'background 0.1s',
				flexShrink: 0,
				opacity: disabled ? (NEW_INTERFACE ? 0.34 : 0.3) : 1,
				pointerEvents: disabled ? 'none' : undefined,
			}}
		>
			<Ico name={name} size={iconSize} color={iconColor} />
			{label && (
				<span style={{
					fontFamily: TYPE.controlLabel.family,
					fontSize: labelSize ?? TYPE.controlLabel.size,
					fontWeight: active ? 600 : 400,
					color: iconColor as string,
					letterSpacing: '0.01em',
					whiteSpace: 'nowrap',
					userSelect: 'none',
				}}>
					{label}
				</span>
			)}
		</button>
	);
	if (!tooltip) return btn;
	return (
		<EnhancedTooltip content={tooltip} shortcut={shortcut} side="bottom">
			{btn}
		</EnhancedTooltip>
	);
}
