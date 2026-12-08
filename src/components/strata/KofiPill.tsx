import React, { useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../design-system/tokens';
import { Ico } from '../../design-system';
import { KOFI_URL } from '../../constants/kofi';

// Small Ko-fi pill with the official cup (v3.28.8): welcome modal and gallery. Quiet on purpose: never a
// primary action, never brand-coloured, one line. A plain link: works the same with a tap.
/** `floating`: opaque, with the selection bar's shadow, for a pill laid over scrolling content (gallery). */
export function KofiPill({ dark, label, floating }: { dark: boolean; label: string; floating?: boolean }) {
	const [hovered, setHovered] = useState(false);
	return (
		<a
			href={KOFI_URL}
			target="_blank"
			rel="noopener noreferrer"
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			style={{
				display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px 0 8px',
				borderRadius: RADIUS.pill, whiteSpace: 'nowrap', textDecoration: 'none',
				border: `1px solid ${hovered ? T.purple20 : dk(dark, T.border, T.borderDark)}`,
				background: dk(dark, T.white, floating ? T.panelDarkOpaque : 'rgba(255,255,255,0.04)'),
				boxShadow: floating ? dk(dark, '0 4px 16px rgba(0,0,0,0.12)', '0 4px 16px rgba(0,0,0,0.5)') : undefined,
				color: dk(dark, T.dark, T.textDark),
				fontFamily: TYPE.controlLabel.family, fontWeight: 600, fontSize: 12,
				transition: 'border-color 120ms ease',
			}}
		>
			<Ico name="kofi" size={18} />
			{label}
		</a>
	);
}
