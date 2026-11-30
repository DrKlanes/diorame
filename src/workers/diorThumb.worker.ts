import { readDiorThumb } from '../utils/diorThumbCore';

// Gallery worker (v3.27.0): reads a .dior and answers with its card's thumbnail, off the main thread. Started by
// utils/galleryThumbs.ts with new Worker(new URL(...), { type: 'module' }).
type Request = { id: number; file: File };

const scope = self as unknown as {
	onmessage: ((e: MessageEvent<Request>) => void) | null;
	postMessage(msg: unknown): void;
};

scope.onmessage = async e => {
	const { id, file } = e.data;
	try {
		scope.postMessage({ id, outcome: await readDiorThumb(file) });
	} catch {
		scope.postMessage({ id, outcome: { kind: 'read' } });
	}
};
