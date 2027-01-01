import React, { useState } from 'react';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { Ico } from '../../../design-system';
import { hasFinePointer, formatShortcut, localizeShortcut, SHORTCUTS_GROUPS } from '../../../utils/keyboardShortcuts';
import { useTranslation } from '../../../i18n';
import { PrivacyNotice } from './PrivacyNotice';
import { GRAINTOUCH_URL, SOUND_CREDITS, writeAboutBug } from './welcomeLinks';
import { ResourceLink } from './WelcomeParts';

// The welcome's second page: what used to hang under the buttons (Graintouch, bug report, shortcuts, UI sounds,
// sound credits, privacy) so the first page stays short and the video keeps its frame. Same items, same behaviour.
export function WelcomeAbout({ dark, onBack, privacyOpen }: { dark: boolean; onBack: () => void; privacyOpen?: boolean }) {
	const { t } = useTranslation();
	const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
	const [creditsExpanded, setCreditsExpanded] = useState(false);
	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const ink = dk(dark, T.dark, T.textDark) as string;

	const text: React.CSSProperties = { fontFamily: TYPE.numericValue.family, fontWeight: 400, fontSize: TYPE.numericValue.size, lineHeight: 1.5, color: muted };
	const toggle: React.CSSProperties = { ...text, background: 'transparent', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, padding: 0 };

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
				<div><ResourceLink href={GRAINTOUCH_URL} mutedColor={muted}>{t('modal.welcome.graintouch')}</ResourceLink></div>
				<div>
					<button onClick={() => writeAboutBug(t)} style={{ ...toggle, textDecoration: 'underline' }}>{t('modal.welcome.bugReport.link')}</button>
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
										{group.items.filter(item => !item.isNew).map(item => (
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
						{SOUND_CREDITS.map(({ name, url }, n) => <React.Fragment key={name}>{n > 0 && (n < SOUND_CREDITS.length - 1 ? ', ' : ' & ')}<ResourceLink href={url} mutedColor={muted}>{name}</ResourceLink></React.Fragment>)}
						{' '}{t('modal.welcome.sounds.creditSuffix')}
					</div>
				)}

				<div><PrivacyNotice color={muted} defaultExpanded={privacyOpen} /></div>
			</div>
		</div>
	);
}
