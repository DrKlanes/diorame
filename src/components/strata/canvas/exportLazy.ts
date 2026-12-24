import { lazyPiece } from '../../../utils/lazyPiece';

type Pieces = typeof import('./exportPieces');

/** Whoever asks for one of these exports has it loaded first (`withPiece`): a file that does not arrive is told there, before
 *  the export starts, and not halfway. The PNG and the live recording stay in the main file (exportHandlers.ts). */
export const exportPieces = lazyPiece(() => import('./exportPieces'));

/** Loaded, it runs in the same turn. */
const lazy = <A extends unknown[], R>(pick: (pieces: Pieces) => (...args: A) => Promise<R>) => (...args: A): Promise<R> => {
	const here = exportPieces.now();
	return here ? pick(here)(...args) : exportPieces.ask().then(pieces => pick(pieces)(...args));
};

export const exportAsTimelapse = lazy(p => p.exportAsTimelapse);
export const exportAsCinemaVideo = lazy(p => p.exportAsCinemaVideo);
export const exportAsSVG = lazy(p => p.exportAsSVG);
export const renderAnimationFrames = lazy(p => p.renderAnimationFrames);
export const exportAsPNGSequence = lazy(p => p.exportAsPNGSequence);
export const exportAsGIF = lazy(p => p.exportAsGIF);
