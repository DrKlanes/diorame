// The door to the new interface (newui/), in a file of its own. If that file does not arrive, the palette and the toolbar of the one before
// come out (nobody is left without tools), and it is told, with a way to try again.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from '../../i18n';
import { lazyPiece, withPiece } from '../../utils/lazyPiece';
import { NEW_INTERFACE } from '../../utils/newInterface';
import { WelcomeModalV2, type WelcomeProps } from './modals/WelcomeModalV2';

/** Not made with `?interfaz=actual`: every lazyPiece is loaded in the background (hooks/usePieceWarmUp.ts). */
const piece = NEW_INTERFACE ? lazyPiece(() => import('./newui/NewInterface').then(m => m.ready())) : null;
/** Longer than this without it, and the interface before it stands in until it comes. */
const PATIENCE_MS = 2500;

const noSubscription = () => () => {};
const nothing = () => null;

/** What is shown: the new interface (of each mode), the one before it (`today`), or for a moment neither, while the new one arrives. `wanted`: false does not ask for it. */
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

/** The welcome of each. It is in the editor from beginning to end: the one place that tells when the new interface does not arrive. */
export function Welcome(props: WelcomeProps) {
	const { New, today } = useNewInterface();
	const { t } = useTranslation();
	// eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the editor opens
	useEffect(() => { if (piece) withPiece(piece, t, () => {}); }, []);
	return New ? <New.welcome {...props} /> : today ? <WelcomeModalV2 {...props} /> : null;
}
