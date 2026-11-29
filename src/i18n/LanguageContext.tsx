import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import type { Language, LanguageContextValue } from './types';
import { getInitialLanguage, persistLanguage } from './detectLanguage';

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
	const [language, setLanguageState] = useState<Language>(() => getInitialLanguage());

	// index.html ships lang="en": the document follows the language of the app
	useEffect(() => {
		document.documentElement.lang = language;
	}, [language]);

	const setLanguage = useCallback((lang: Language) => {
		setLanguageState(lang);
		persistLanguage(lang);
	}, []);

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
