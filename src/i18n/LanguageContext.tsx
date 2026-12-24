import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import type { Language, LanguageContextValue } from './types';
import { getInitialLanguage, persistLanguage } from './detectLanguage';
import { dictionaries, translate } from './dictionary';
import { withPiece } from '../utils/lazyPiece';

const LanguageContext = createContext<LanguageContextValue | null>(null);

/** `initial`: the language whose dictionary main.tsx has loaded. */
export function LanguageProvider({ children, initial }: { children: ReactNode; initial?: Language }) {
	const [language, setLanguageState] = useState<Language>(() => initial ?? getInitialLanguage());

	// index.html ships lang="en": the document follows the language of the app
	useEffect(() => {
		document.documentElement.lang = language;
	}, [language]);

	const wanted = useRef(language);
	const setLanguage = useCallback((lang: Language) => {
		wanted.current = lang;
		// Its words first: until they are here, the app stays in the language it was.
		withPiece(dictionaries[lang], (key, params) => translate(language, key, params), () => {
			if (wanted.current !== lang) return;  // the other one was chosen while this one was on its way
			setLanguageState(lang);
			persistLanguage(lang);
		});
	}, [language]);

	return (
		<LanguageContext.Provider value={{ language, setLanguage }}>
			{children}
		</LanguageContext.Provider>
	);
}

export function useLanguage(): LanguageContextValue {
	const ctx = useContext(LanguageContext);
	if (!ctx) {
		throw new Error('useLanguage must be used within a LanguageProvider');
	}
	return ctx;
}
