// Dark paper: the third button of the view column, in DRAW and in CINEMA, and a row of the file's sheet.
import { useTranslation } from '../../../../i18n';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { canTurnPaper } from '../../../../utils/turnPaper';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import type { Key } from './usePiece';

export function usePaper() {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const isDark = state.isDarkMode, text = t('topbar.darkPaper');
	const key: Key = { tip: { text, shortcut: localizeShortcut('Shift+D', t) }, act: () => { if (canTurnPaper(getState())) dispatch({ type: 'TOGGLE_DARK_MODE' }); } };
	return { isDark, key, button: <button type="button" className="nu-key" data-key="paper" aria-label={text} aria-pressed={isDark}><i /><Icon name="darkPaper" /></button> };
}
