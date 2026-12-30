import { useCallback } from 'react';
import { useTranslation, type TranslationParams } from '../../../../i18n';
import { en } from '../../../../i18n/dictionaries/help.en';
import { es } from '../../../../i18n/dictionaries/help.es';
import { interpolate } from '../../../../i18n/interpolate';

const WORDS = { en, es };
/** The app's `t`, that also knows the help's own dictionary. */
export function useHelpWords() {
	const { t: general, language } = useTranslation();
	return useCallback((key: string, params?: TranslationParams): string => {
		const said = WORDS[language][key];
		return said === undefined ? general(key, params) : params ? interpolate(said, params) : said;
	}, [general, language]);
}
