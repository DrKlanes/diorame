// The screen that tells a phone the editor is not for it, in the new interface (modals/MobileBlockScreenV2.tsx has what it does).
import { useEffect, useState } from 'react';
import { useTranslation } from '../../../../i18n';
import { Logo } from '../home/Logo';
import { Act, Acts } from './pieces';
import { useSystemDark } from './useSystemDark';

export function PhoneScreen({ about, onAbout, onLook, onSend, onVideo }: { about: string; onAbout: () => void; onLook: () => void; onSend: () => void; onVideo: () => void }) {
	const { t } = useTranslation();
	const dark = useSystemDark();
	const [privacy, setPrivacy] = useState(false);
	// The notices are out of here, in the page (toast-provider.tsx).
	useEffect(() => {
		const page = document.documentElement;
		page.dataset.nvNotices = dark ? 'dark' : 'light';
		return () => { delete page.dataset.nvNotices; };
	}, [dark]);
	return (
		<main className="nv nv-page nv-door" data-nu={dark ? 'dark' : 'light'}>
			<div>
				<Logo dark={dark} />
				<h1>{t('modal.mobile.primary')}</h1>
				<p>{t('modal.mobile.secondary')}</p>
				<Acts>
					<Act main onClick={onLook}>{t('viewer.cta.title')}</Act>
					<Act onClick={onSend}>{t('modal.mobile.send')}</Act>
					<Act onClick={onVideo}>{t('modal.mobile.video')}</Act>
				</Acts>
				<footer>
					<a href={about} target="_blank" rel="noopener noreferrer" onClick={onAbout}>{t('modal.mobile.about')}</a>
					<button type="button" aria-expanded={privacy} onClick={() => setPrivacy(open => !open)}>{t('modal.privacy.title')}</button>
					{privacy && <p>{t('modal.privacy.body')}</p>}
				</footer>
			</div>
		</main>
	);
}
