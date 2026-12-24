import { lazyPiece, type Piece } from '../utils/lazyPiece';
import { interpolate } from './interpolate';
import type { Dictionary, Language, TranslationParams } from './types';

/** Each language in a file of its own. Nothing is painted until the one of the app is here (main.tsx), so a key is never on
 *  screen; the other is loaded with the rest of the pieces, so switching needs no network. */
export const dictionaries: Record<Language, Piece<Dictionary>> = {
	en: lazyPiece(() => import('./dictionaries/en').then(m => m.en)),
	es: lazyPiece(() => import('./dictionaries/es').then(m => m.es)),
};

export function translate(language: Language, key: string, params?: TranslationParams): string {
	const raw = dictionaries[language].now()?.[key] ?? key;  // fallback: returns the key itself if missing
	return params ? interpolate(raw, params) : raw;
}
