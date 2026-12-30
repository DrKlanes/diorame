// A drawing sent to go on a table, opened inside an app that has no camera to give (Instagram's own browser): the
// same link, in the browser that can. The computer still has it to give for as long as its code is up.
import { useState } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { handOverLink } from '../../../utils/handOverLink';
import { worn } from '../viewer/look';
import { RAISED, SMALL, SOLID } from '../viewer/viewerStyles';

export function TableElsewhere({ browser, link }: { browser: 'safari' | 'chrome'; link: string }) {
	const { t } = useTranslation();
	const [handed, setHanded] = useState<'copied' | 'failed' | null>(null);
	const copy = async () => { setHanded(await handOverLink({ url: link, text: '' }, false) === 'copied' ? 'copied' : 'failed'); };
	const dress = worn();
	if (dress) return (
		<dress.Elsewhere said={t(browser === 'safari' ? 'viewer.table.elsewhere.safari' : 'viewer.table.elsewhere.chrome')} go={browser === 'safari' ? `x-safari-${link}` : null}
			copy={t(handed === 'copied' ? 'viewer.send.copied' : 'viewer.send.copy')} onCopy={() => void copy()} failed={handed === 'failed' ? t('viewer.table.elsewhere.copyFailed') : null}
			foot={t(browser === 'safari' ? 'viewer.table.elsewhere.safariFoot' : 'viewer.table.elsewhere.foot')} />
	);
	return (
		<>
			<span>{t(browser === 'safari' ? 'viewer.table.elsewhere.safari' : 'viewer.table.elsewhere.chrome')}</span>
			{/* iOS hands this scheme to Safari; there is no such thing for Chrome that every app lets through */}
			{browser === 'safari' && <a href={`x-safari-${link}`} style={{ ...SOLID, textDecoration: 'none' }}>{t('viewer.table.elsewhere.go')}</a>}
			<button type="button" onClick={() => void copy()} style={browser === 'safari' ? RAISED : SOLID}>
				<Ico name={handed === 'copied' ? 'check' : 'duplicate'} size={18} />
				<span aria-live="polite">{t(handed === 'copied' ? 'viewer.send.copied' : 'viewer.send.copy')}</span>
			</button>
			{handed === 'failed' && <p role="alert" style={SMALL}>{t('viewer.table.elsewhere.copyFailed')}</p>}
			<p style={SMALL}>{t(browser === 'safari' ? 'viewer.table.elsewhere.safariFoot' : 'viewer.table.elsewhere.foot')}</p>
		</>
	);
}
