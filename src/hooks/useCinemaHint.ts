import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '../i18n';
import type { CinematicType } from '../types/strataTypes';

const HINTS_KEY = 'diorame-cinema-hints';
const HINT_TIMES = 3;

type Hint = 'viewport.cinema.doubleTapHint' | 'viewport.cinema.storytellingHint' | 'viewport.cinema.flatHint';

// How each kind of preset is framed, said a few times and no more: the pill has no room for a sentence, and a touch
// screen has no hover to show the button's help.
function sayHint(hint: Hint, text: string): void {
	try {
		const seen = JSON.parse(localStorage.getItem(HINTS_KEY) ?? '{}') as Partial<Record<Hint, number>>;
		const times = seen[hint] ?? 0;
		if (times >= HINT_TIMES) return;
		localStorage.setItem(HINTS_KEY, JSON.stringify({ ...seen, [hint]: times + 1 }));
	} catch {
		return;
	}
	toast(text, { id: 'cinema-hint', duration: 3500 });
}

/** The hint of a camera, that also comes out as a notice when it is chosen. */
export function useCinemaHint(type: CinematicType): Hint {
	const { t } = useTranslation();
	const hint: Hint = type === 'storytelling' ? 'viewport.cinema.storytellingHint' : type === 'orbit' ? 'viewport.cinema.doubleTapHint' : 'viewport.cinema.flatHint';
	const saidRef = useRef<Hint | null>(null);
	useEffect(() => {
		if (saidRef.current === hint) return;
		saidRef.current = hint;
		sayHint(hint, t(hint));
	}, [hint, t]);
	return hint;
}
