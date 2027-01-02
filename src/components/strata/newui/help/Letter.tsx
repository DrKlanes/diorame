// The letter that comes out with the new interface (door.tsx says until when): what it says, in the card of the offer (Help.tsx). In a low window
// only this goes up and down: its title, its cross and its buttons stay (help.css).
import { Icon } from '../glyphs';
import { LogoOwl } from '../LogoOwl';
import { DROP } from './demosInk';
import type { useHelpWords } from './useHelpWords';

export function Letter({ t }: { t: ReturnType<typeof useHelpWords> }) {
	// The name, up to the comma, weighs more than who it is.
	const sign = t('help.letter.sign'), name = sign.indexOf(',');
	return (
		<div id="nu-help-says" className="nu-letter">
			<p>{t('help.letter.why')}</p>
			<p>{t('help.letter.new')}</p>
			<ul role="list">
				{/* The drop that hangs from the hand when a colour is dragged: there is no pictogram for it. */}
				<li><svg className="nu-icon" width={22} height={22} viewBox="0 0 24 24" aria-hidden="true"><path d={DROP} transform="translate(12 21.6) scale(.45)" /></svg>{t('help.letter.ink')}</li>
				<li><Icon name="eraseElement" />{t('help.letter.erase')}</li>
				<li><Icon name="layers" />{t('help.letter.layers')}</li>
			</ul>
			<div className="nu-letter-end">
				<div>
					<p>{t('help.letter.yours')}</p>
					<p className="nu-letter-sign"><b>{sign.slice(0, name)}</b>{sign.slice(name)}</p>
				</div>
				<LogoOwl tall={84} />
			</div>
		</div>
	);
}
