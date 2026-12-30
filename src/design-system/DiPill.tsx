import React from 'react';
import { T, RADIUS, SHADOW, BLUR, boxLine, dk } from './tokens';

interface DiPillProps {
	dark: boolean;
	height?: number;
	padding?: string;
	gap?: number;
	style?: React.CSSProperties;
	children: React.ReactNode;
}

export function DiPill({
	dark,
	height = 40,
	padding = '0 8px',
	gap = 2,
	style,
	children,
}: DiPillProps) {
	return (
		<div data-bar style={{
			height,
			padding,
			gap,
			display: 'flex',
			alignItems: 'center',
			backgroundColor: dk(dark, T.white, T.panelDark),
			border: boxLine(dark),
			borderRadius: RADIUS.bar,
			boxShadow: SHADOW.surface,
			backdropFilter: BLUR.default,
			WebkitBackdropFilter: BLUR.default,
			...style,
		}}>
			{children}
		</div>
	);
}
