import React, { useState } from 'react';
import { T, TYPE, RADIUS, SIZE, dk } from '../../../design-system/tokens';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { useDiModalContext } from './DiModalContext';

const ACTION_BASE: React.CSSProperties = {
	display: 'inline-flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: 6,
	height: SIZE.action,
	paddingLeft: 16,
	paddingRight: 16,
	borderRadius: RADIUS.pill,
	border: 'none',
	cursor: 'pointer',
	fontFamily: TYPE.controlLabel.family,
	fontWeight: 600,
	fontSize: 13,
	transition: 'background 0.1s, color 0.1s, opacity 0.1s, border-color 0.1s',
	flexShrink: 0,
	whiteSpace: 'nowrap' as const,
};

// Larger variant — same visual style as PrimaryAction, bigger touch target.
// fontSize inherited from ACTION_BASE (13) — keeps Lg buttons visually consistent
// with non-Lg siblings when mixed in the same row (e.g. WelcomeModal CTAs).
const ACTION_BASE_LG: React.CSSProperties = {
	...ACTION_BASE,
	height: SIZE.actionLarge,
	paddingLeft: 18,
	paddingRight: 18,
	borderRadius: RADIUS.pill,
};

/** What cannot be pressed. */
const OFF = NEW_INTERFACE ? 0.34 : 0.45;

type ActionProps = {
	children: React.ReactNode;
	onClick?: () => void;
	disabled?: boolean;
};

/** The new interface: one button of ink in a window, the last one, that is the one that keeps the drawing. What throws it away is a line, like the rest. */
const OF_INK: React.CSSProperties = { background: T.purple, color: T.onPurple, border: 'none', order: 1 };
const OF_LINE: React.CSSProperties = { background: 'transparent', color: T.dark, border: `1px solid ${T.border}` };

export function PrimaryAction({ children, onClick, disabled }: ActionProps) {
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE,
				background: T.purple,
				color: T.onPurple,
				opacity: disabled ? OFF : hovered ? 0.87 : 1,
			}}
		>
			{children}
		</button>
	);
}

/** `keeps`: it is the one that keeps the drawing, where the other one throws it away. */
export function SecondaryAction({ children, onClick, disabled, keeps }: ActionProps & { keeps?: boolean }) {
	const { dark } = useDiModalContext();
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			data-di-cancel="true"
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE,
				background: hovered ? dk(dark, T.light, T.hoverDark) : 'transparent',
				color: dk(dark, T.dark, T.textDark),
				border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
				opacity: disabled ? OFF : 1,
				...(NEW_INTERFACE && keeps ? OF_INK : null),
			}}
		>
			{children}
		</button>
	);
}

export function DestructiveAction({ children, onClick, disabled }: ActionProps) {
	const { dark } = useDiModalContext();
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE,
				background: hovered
					? dk(dark, T.dangerHover, T.dangerHoverDark)
					: dk(dark, T.danger, T.dangerDark),
				color: T.onPurple,
				opacity: disabled ? OFF : 1,
				...(NEW_INTERFACE ? OF_LINE : null),
			}}
		>
			{children}
		</button>
	);
}

/** `cancel`: the way out that changes nothing — an `alert` starts with the focus here. */
export function TertiaryAction({ children, onClick, disabled, cancel }: ActionProps & { cancel?: boolean }) {
	const { dark } = useDiModalContext();
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			data-di-cancel={cancel ? 'true' : undefined}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE,
				background: hovered ? dk(dark, T.light, T.hoverDark) : 'transparent',
				color: hovered
					? dk(dark, T.dark, T.textDark)
					: NEW_INTERFACE ? T.dark : dk(dark, T.muted, T.textDarkMuted),
				border: NEW_INTERFACE ? `1px solid ${T.border}` : 'none',
				opacity: disabled ? OFF : 1,
			}}
		>
			{children}
		</button>
	);
}

export function PrimaryActionLg({ children, onClick, disabled }: ActionProps) {
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE_LG,
				background: T.purple,
				color: T.onPurple,
				opacity: disabled ? OFF : hovered ? 0.87 : 1,
			}}
		>
			{children}
		</button>
	);
}

export function SecondaryActionLg({ children, onClick, disabled }: ActionProps) {
	const { dark } = useDiModalContext();
	const [hovered, setHovered] = useState(false);
	return (
		<button
			data-act
			onClick={onClick}
			disabled={disabled}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				...ACTION_BASE_LG,
				background: hovered ? dk(dark, T.light, T.hoverDark) : 'transparent',
				color: dk(dark, T.dark, T.textDark),
				border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
				opacity: disabled ? OFF : 1,
			}}
		>
			{children}
		</button>
	);
}
