import { useEffect } from 'react';
import '../components/strata/canvas/seenLightLazy';
import { pieces } from '../utils/lazyPiece';

const whenIdle = () => new Promise<void>(resolve => {
	// Safari has no requestIdleCallback: a breath between one piece and the next.
	if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 1000 }); else setTimeout(resolve, 100);
});

/** Loads the pieces of the editor (utils/lazyPiece.ts) one by one once it is on screen. With no network it stops, and goes on
 *  when it comes back. */
export function usePieceWarmUp(): void {
	useEffect(() => {
		let left = false, running = false;
		const run = async () => {
			if (running) return;
			running = true;
			try {
				// A piece may bring more with it (the FX panel, its rows): the list grows while it is walked.
				for (const piece of pieces) {
					if (piece.now()) continue;
					await whenIdle();
					if (left) return;
					await piece.ask();
				}
			} catch { /* told when the piece is asked for, not now */ } finally { running = false; }
		};
		void run();
		window.addEventListener('online', run);
		return () => { left = true; window.removeEventListener('online', run); };
	}, []);
}
