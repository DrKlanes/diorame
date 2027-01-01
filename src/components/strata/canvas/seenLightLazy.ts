// The light of Dentro (seenLight.ts), in a file of its own: the new interface brings it with it, and today's loads it with the other
// pieces, as it only opens drawings that have it. Until it is here those shapes are lit as the older ones; then all is painted again.
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { lazyPiece } from '../../../utils/lazyPiece';
import { seenLight } from './light';

lazyPiece(() => import('./seenLight').then(({ SEEN_LIGHT }) => {
	if (!seenLight.of) {
		seenLight.of = SEEN_LIGHT;
		window.dispatchEvent(new Event(IMAGE_DECODED_EVENT));
	}
	return SEEN_LIGHT;
}));
