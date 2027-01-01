// The light of Dentro (seenLight.ts), in a file of its own: the new interface brings it with it, and today's loads it with the other
// pieces, as it only opens drawings that have it. Until it is here those shapes are lit as the older ones; then all is painted again.
// The viewer has a page with no editor, and brings it itself (viewer/bakeLayers.ts).
import { lazyPiece } from '../../../utils/lazyPiece';

lazyPiece(() => import('./seenLight').then(({ bringSeenLight }) => { bringSeenLight(); return true; }));
