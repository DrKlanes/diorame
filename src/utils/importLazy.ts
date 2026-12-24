import { lazyPiece } from './lazyPiece';

export const importPieces = lazyPiece(() => import('./importPieces'));
