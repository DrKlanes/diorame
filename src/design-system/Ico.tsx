import React from 'react';
import { ICONS } from './icons';

/** With the new interface, its pictograms take the place of the icons that mean the same (newui/pictures.tsx). */
let pictureOf: ((name: string, size: number) => React.ReactNode) | null = null;
export const setPictures = (of: typeof pictureOf) => { pictureOf = of; };

interface IcoProps {
	name: string;
	size?: number;
	color?: string;
	style?: React.CSSProperties;
}

export function Ico({ name, size = 20, color = 'currentColor', style }: IcoProps) {
	const picture = pictureOf?.(name, size);
	if (picture) return <span style={{ color, flexShrink: 0, display: 'block', ...style }}>{picture}</span>;
	const path = ICONS[name];
	if (!path) {
		if (import.meta.env.DEV) {
			console.warn(`[Ico] Unknown icon: "${name}"`);
		}
		return null;
	}
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.5}
			strokeLinecap="round"
			strokeLinejoin="round"
			style={{ color, flexShrink: 0, display: 'block', ...style }}
			dangerouslySetInnerHTML={{ __html: path }}
		/>
	);
}
