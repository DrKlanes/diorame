// The second page of the welcome: rows of text, and the ones that have something to tell, open under themselves.
import { useState, type ReactNode } from 'react';
import { useTranslation } from '../../../../i18n';
import { formatShortcut, hasFinePointer, localizeShortcut, SHORTCUTS_GROUPS } from '../../../../utils/keyboardShortcuts';
import { DUMAKER_URL, GRAINTOUCH_URL, SOUND_CREDITS, writeAboutBug } from '../../modals/welcomeLinks';
import { Icon } from '../glyphs';
import { LogoOwl } from '../LogoOwl';

/** What today's interface calls by another name: here, as in its button, also in the list. */
const CALLED: Record<string, string> = { 'shortcuts.label.darkMode': 'topbar.darkPaper', 'shortcuts.label.openShortcuts': 'topbar.info.about', 'shortcuts.label.exportSvg': 'take.svg.shortcut', 'shortcuts.label.exportSvgz': 'take.svgz.shortcut' };
/** What opens is read without having to look for it. */
const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

type Row = 'shortcuts' | 'credits' | 'privacy';

export function More({ privacyOpen, onBack }: { privacyOpen: boolean; onBack: () => void }) {
	const { t } = useTranslation();
	const [open, setOpen] = useState<ReadonlySet<Row>>(() => new Set(privacyOpen ? ['privacy'] : []));
	const row = (id: Row, name: string, text: ReactNode) => (
		<div>
			<button type="button" className="nu-tell" aria-expanded={open.has(id)} onClick={() => setOpen(prev => { const next = new Set(prev); if (!next.delete(id)) next.add(id); return next; })}>{name}</button>
			{open.has(id) && <div ref={intoView}>{text}</div>}
		</div>
	);
	return (
		<>
			<div className="nu-more-head">
				<button type="button" className="nu-back-key" onClick={onBack} aria-label={t('modal.welcome.about.back')}><Icon name="back" size={18} /></button>
				<b>{t('modal.welcome.about.link')}</b>
			</div>
			<div className="nu-more">
				<div className="nu-by"><LogoOwl tall={48} /><a className="nu-link" href={DUMAKER_URL} target="_blank" rel="noopener noreferrer">@dumaker</a></div>
				<p>{t('modal.welcome.noAi')}</p>
				<a className="nu-tell" href={GRAINTOUCH_URL} target="_blank" rel="noopener noreferrer">{t('modal.welcome.graintouch')}</a>
				<button type="button" className="nu-tell" onClick={() => writeAboutBug(t)}>{t('modal.welcome.bugReport.link')}</button>
				{hasFinePointer() && row('shortcuts', t('modal.welcome.shortcuts'), (
					<div className="nu-shortcuts">
						{SHORTCUTS_GROUPS.map(group => (
							<dl key={group.categoryKey}>
								<dt>{t(group.categoryKey)}</dt>
								{group.items.map(item => (
									<div key={item.labelKey}><dt>{t(CALLED[item.labelKey] ?? item.labelKey)}</dt><dd>{localizeShortcut(formatShortcut(item.shortcut), t)}{item.qualifierKey ? ` (${t(item.qualifierKey)})` : ''}</dd></div>
								))}
							</dl>
						))}
					</div>
				))}
				{row('credits', t('modal.welcome.sounds.credits'), (
					<p>{t('modal.welcome.sounds.creditPrefix')} {SOUND_CREDITS.map(({ name, url }, i) => <span key={name}>{i > 0 && (i < SOUND_CREDITS.length - 1 ? ', ' : ' & ')}<a href={url} target="_blank" rel="noopener noreferrer">{name}</a></span>)} {t('modal.welcome.sounds.creditSuffix')}</p>
				))}
				{row('privacy', t('modal.privacy.title'), <p>{t('modal.privacy.body')}</p>)}
			</div>
		</>
	);
}
