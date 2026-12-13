import React, { useState } from 'react';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { Ico } from '../../../design-system';
import { APP_VERSION } from '../../../constants/version';
import { hasFinePointer, formatShortcut, localizeShortcut, SHORTCUTS_GROUPS } from '../../../utils/keyboardShortcuts';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { PrivacyNotice } from './PrivacyNotice';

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

// The welcome's second page (v3.28.9): what used to hang under the buttons (Graintouch, bug report, shortcuts, UI sounds,
// sound credits, privacy) so the first page stays short and the video keeps its frame. Same items, same behaviour.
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

export function WelcomeAbout({ dark, onBack, privacyOpen }: { dark: boolean; onBack: () => void; privacyOpen?: boolean }) {
	const { t } = useTranslation();
	const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
	const [creditsExpanded, setCreditsExpanded] = useState(false);
	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const ink = dk(dark, T.dark, T.textDark) as string;

	const text: React.CSSProperties = { fontFamily: TYPE.numericValue.family, fontWeight: 400, fontSize: TYPE.numericValue.size, lineHeight: 1.5, color: muted };
	const toggle: React.CSSProperties = { ...text, background: 'transparent', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, padding: 0 };

	const handleBugReport = () => {
		const addr = ['dumaker', 'gmail.com'].join('@');
		const subject = encodeURIComponent(t('modal.welcome.bugReport.subject', { version: APP_VERSION }));
		const body = encodeURIComponent(t('modal.welcome.bugReport.body'));
		window.open('mailto:' + addr + '?subject=' + subject + '&body=' + body, '_blank');
	};

	return (
		<div style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: '20px 24px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
			<button
				type="button"
				onClick={onBack}
				style={{ ...toggle, color: T.purple, fontWeight: 500, alignSelf: 'flex-start', marginBottom: 6 }}
			>
				<Ico name="chevron-left" size={14} color={T.purple} />
				{t('modal.welcome.about.back')}
			</button>

			<div style={{ ...text, display: 'flex', flexDirection: 'column', gap: 6 }}>
				<div>{t('modal.welcome.noAi')}</div>
				<div><ResourceLink href="https://apps.apple.com/pa/app/graintouch/id6740813845" mutedColor={muted}>{t('modal.welcome.graintouch')}</ResourceLink></div>
				<div>
					<button onClick={handleBugReport} style={{ ...toggle, textDecoration: 'underline' }}>{t('modal.welcome.bugReport.link')}</button>
				</div>

				{hasFinePointer() && (
					<div>
						<button onClick={() => setShortcutsExpanded(!shortcutsExpanded)} aria-expanded={shortcutsExpanded} style={toggle}>
							<span style={{ textDecoration: 'underline' }}>{t('modal.welcome.shortcuts')}</span>
							<Ico name={shortcutsExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={muted} />
						</button>
						{shortcutsExpanded && (
							<div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
								{SHORTCUTS_GROUPS.map(group => (
									<div key={group.categoryKey}>
										<div style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 400, fontSize: 10, textTransform: 'uppercase' as const, letterSpacing: '0.06em', color: muted, marginBottom: 6 }}>
											{t(group.categoryKey)}
										</div>
										{group.items.map(item => (
											<div key={item.labelKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, fontSize: 10, lineHeight: '20px' }}>
												<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 400, fontSize: 10, color: ink }}>{t(item.labelKey)}</span>
												<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: 500, fontSize: 10, color: muted, letterSpacing: '0.02em' }}>
													{localizeShortcut(formatShortcut(item.shortcut), t)}{item.qualifierKey ? ` (${t(item.qualifierKey)})` : ''}
												</span>
											</div>
										))}
									</div>
								))}
							</div>
						)}
					</div>
				)}

				<div>
					<button onClick={() => setCreditsExpanded(!creditsExpanded)} aria-expanded={creditsExpanded} style={toggle}>
						<span style={{ textDecoration: 'underline' }}>{t('modal.welcome.sounds.credits')}</span>
						<Ico name={creditsExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={muted} />
					</button>
				</div>
				{creditsExpanded && (
					<div>
						{t('modal.welcome.sounds.creditPrefix')}{' '}
						<ResourceLink href="https://pixabay.com/es/users/juniorsoundays-19205462/" mutedColor={muted}>Juniorsoundays</ResourceLink>
						{', '}
						<ResourceLink href="https://pixabay.com/es/users/freesound_community-46691455/" mutedColor={muted}>freesound_community</ResourceLink>
						{' & '}
						<ResourceLink href="https://pixabay.com/es/users/photoqueiros-44078343/" mutedColor={muted}>Photoqueiros</ResourceLink>
						{' '}{t('modal.welcome.sounds.creditSuffix')}
					</div>
				)}

				<div><PrivacyNotice color={muted} defaultExpanded={privacyOpen} /></div>
			</div>
		</div>
	);
}
