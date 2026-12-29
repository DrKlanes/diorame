// The foot of the welcome, the same in its two pages: the sounds, the language, and which version this is.
import { APP_VERSION } from '../../../../constants/version';
import { useLanguage, useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';

export function Foot() {
	const { t } = useTranslation();
	const { language, setLanguage } = useLanguage();
	const { state, dispatch } = useStrata();
	const on = state.soundsEnabled, sounds = t('modal.welcome.sounds.toggle');
	return (
		<div className="nu-home-foot">
			<button type="button" className="nu-sound" aria-pressed={on} aria-label={sounds} title={sounds} onClick={() => dispatch({ type: 'SET_SOUNDS_ENABLED', payload: !on })}>
				<i /><Icon name={on ? 'sound' : 'soundOff'} />
			</button>
			<button type="button" className="nu-lang" aria-pressed={language === 'en'} aria-label="English" onClick={() => setLanguage('en')}>EN</button>
			<button type="button" className="nu-lang" aria-pressed={language === 'es'} aria-label="Español" onClick={() => setLanguage('es')}>ES</button>
			<span className="nu-quiet">v{APP_VERSION}</span>
		</div>
	);
}
