// The door to the new interface (newui/), in a file of its own that only a browser with it on asks for
// (utils/newInterface.ts). If that file does not arrive, today's palette and toolbar come out: nobody is left without tools.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { lazyPiece } from '../../utils/lazyPiece';
import { NEW_INTERFACE } from '../../utils/newInterface';
import { WelcomeModalV2, type WelcomeProps } from './modals/WelcomeModalV2';

/** Only made with the switch on: every lazyPiece is loaded in the background (hooks/usePieceWarmUp.ts). */
const piece = NEW_INTERFACE ? lazyPiece(() => import('./newui/NewInterface').then(m => m.ready())) : null;
/** Longer than this without it, and today's interface stands in until it comes. */
const PATIENCE_MS = 2500;

const noSubscription = () => () => {};
const nothing = () => null;

/** What is shown: today's interface, the new one (of each mode), or for a moment neither, while the new one arrives. `wanted`: false does not ask for it. */
export function useNewInterface(wanted = true) {
	const New = useSyncExternalStore(piece?.subscribe ?? noSubscription, piece?.now ?? nothing);
	const [standIn, setStandIn] = useState(false);
	useEffect(() => {
		if (!wanted || !piece || piece.now()) return;
		const timer = setTimeout(() => setStandIn(true), PATIENCE_MS);
		piece.ask().catch(() => setStandIn(true));
		return () => clearTimeout(timer);
	}, [wanted]);
	return { New, today: !piece || (!New && standIn) };
}

/** The welcome of each. */
export function Welcome(props: WelcomeProps) {
	const { New, today } = useNewInterface();
	return New ? <New.welcome {...props} /> : today ? <WelcomeModalV2 {...props} /> : null;
}
