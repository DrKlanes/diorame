// The door to the help. All of it, with its texts and its pictures, is in a file of its own (Help.tsx): it is asked for from «Ayuda», or to
// offer it the first time, and never in the background. Here, only whether it has come.
import { useSyncExternalStore, type Dispatch } from 'react';
import type { useTranslation } from '../../../../i18n';
import type { Action } from '../../../../types/strataActions';
import type { AppState } from '../../../../types/strataTypes';
import { askedPiece, withPiece } from '../../../../utils/lazyPiece';
import type { Ink } from '../ink';

export type Strata = { dispatch: Dispatch<Action>; getState: () => AppState };

const piece = askedPiece(() => import('./Help'));
const OFFERED_KEY = 'diorame-help-offered';

/** «Ayuda», in the menu: the map of every piece. */
export function openHelp(strata: Strata, t: ReturnType<typeof useTranslation>['t']): void {
	withPiece(piece, t, () => void piece.now()!.openMap(strata));
}

/** After «Empezar a dibujar», once on each device. If it does not come, or comes when something is already drawn, it is for the next time. */
export function offerHelp(strata: Strata): void {
	try { if (localStorage.getItem(OFFERED_KEY)) return; } catch { return; }
	const { shapes } = strata.getState();
	piece.ask().then(({ offer }) => {
		if (strata.getState().shapes === shapes && offer(strata)) localStorage.setItem(OFFERED_KEY, 'true');
	}).catch(() => { /* Nobody asked for it: nothing to tell */ });
}

export function HelpHost({ dark }: { dark: boolean }) {
	const here = useSyncExternalStore(piece.subscribe, piece.now);
	return here && <here.Help dark={dark} />;
}

/** While the help tells the light, the palette is shown as if the layer had one (Help.tsx). Nothing changes in the drawing. */
let shown: ((ink: Ink) => Ink) | null = null;
const hears = new Set<() => void>();
const hear = (f: () => void) => { hears.add(f); return () => { hears.delete(f); }; };
export function showInk(as: typeof shown): void { shown = as; hears.forEach(f => f()); }
export function useShownInk(ink: Ink): Ink {
	const as = useSyncExternalStore(hear, () => shown);
	return as ? as(ink) : ink;
}
