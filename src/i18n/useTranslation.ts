import { useCallback } from 'react';
import { translate } from './dictionary';
import { useLanguage } from './LanguageContext';
import type { TranslationParams } from './types';

export function useTranslation() {
	const { language } = useLanguage();

	const t = useCallback((key: string, params?: TranslationParams): string => translate(language, key, params), [language]);

	return { t, language };
}
