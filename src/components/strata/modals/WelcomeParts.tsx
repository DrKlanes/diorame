// What both pages of the welcome have: a link, and the switch of the interface's sounds.
import React, { useState } from 'react';
import { T, TYPE } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';

export function ResourceLink({ href, children, mutedColor, onClick }: { href: string; children: React.ReactNode; mutedColor?: string; onClick?: React.MouseEventHandler }) {
	const [hovered, setHovered] = useState(false);
	const isMuted = mutedColor !== undefined;
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			onClick={onClick}
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			style={{
				color: isMuted ? mutedColor : T.purple,
				textDecoration: isMuted ? 'underline' : (hovered ? 'underline' : 'none'),
			}}
		>
			{children}
		</a>
	);
}

export function SoundsToggle({ color }: { color: string }) {
	const { t } = useTranslation();
	const { state, dispatch } = useStrata();
	return (
		<label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color, fontFamily: TYPE.numericValue.family, fontWeight: 400, fontSize: TYPE.numericValue.size }}>
			<input
				type="checkbox"
				checked={state.soundsEnabled}
				onChange={e => dispatch({ type: 'SET_SOUNDS_ENABLED', payload: e.target.checked })}
				style={{ cursor: 'pointer', accentColor: '#7c5cbf', margin: 0 }}
			/>
			<span>{t('modal.welcome.sounds.toggle')}</span>
		</label>
	);
}
