// The new interface's look for the diorama viewer, «Enviar al móvil» and the phone's screen (newui/viewer/ViewerLook.tsx): the
// browser that looks decides (utils/newInterface.ts), never the link. With `?interfaz=actual` nothing of it is asked for. It comes with
// the screen it dresses; if it takes too long, or does not arrive, that screen comes out as today's, from beginning to end.
import { useEffect, useState } from 'react';
import { askedPiece } from '../../../utils/lazyPiece';
import { NEW_INTERFACE } from '../../../utils/newInterface';

const piece = NEW_INTERFACE ? askedPiece(() => import('../newui/viewer/ViewerLook')) : null;
export type Look = typeof import('../newui/viewer/ViewerLook');
const PATIENCE_MS = 2500;

const arrival = () => Promise.race([piece!.ask().catch(() => {}), new Promise<void>(stop => { setTimeout(stop, PATIENCE_MS); })]);

/** Loads a screen, and its look with it. */
export const dressed = <M>(load: () => Promise<M>): Promise<M> => (piece ? Promise.all([load(), arrival()]).then(([screen]) => screen) : load());

let mine: Look | null = null;
/** For a screen: what it wears for as long as it is up. Null: today's. */
export function useDress(): Look | null {
	const [dress] = useState(() => (mine = piece?.now() ?? null));
	return dress;
}
/** For what is inside of it. */
export const worn = () => mine;

/** For the first screen of all, that loads with the page: undefined while its look is on its way. */
export function useDressSoon(): Look | null | undefined {
	const [dress, setDress] = useState<Look | null | undefined>(() => (piece ? piece.now() ?? undefined : null));
	useEffect(() => {
		if (dress !== undefined) return;
		let gone = false;
		void arrival().then(() => { if (!gone) setDress(piece!.now()); });
		return () => { gone = true; };
	}, [dress]);
	return dress;
}
