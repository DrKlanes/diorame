import React from 'react';
import { T, RADIUS, SHADOW, BLUR, boxLine, dk } from './tokens';

interface DiPanelProps {
	dark: boolean;
	children: React.ReactNode;
	width?: number | string;
	radius?: number;
	padding?: string;
	style?: React.CSSProperties;
	className?: string;
}

export function DiPanel({
	dark,
	children,
	width,
	radius = RADIUS.panel,
	padding = '12px',
	style,
	className,
}: DiPanelProps) {
	return (
		<div
			data-box
			className={className}
			style={{
				width: width ?? 'auto',
				padding,
				backgroundColor: dk(dark, T.white, T.panelDark),
				border: boxLine(dark),
				borderRadius: radius,
				boxShadow: SHADOW.surface,
				backdropFilter: BLUR.default,
				WebkitBackdropFilter: BLUR.default,
				display: 'flex',
				flexDirection: 'column',
				gap: 8,
				...style,
			}}
		>
			{children}
		</div>
	);
}
