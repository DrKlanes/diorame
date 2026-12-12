import { composePsd } from '../utils/psdCompose';

// PSD worker (v3.30.7): reads a PSD and answers with its layers as trimmed PNGs, off the main thread (ag-psd decodes
// synchronously). Started by utils/psdImport.ts with new Worker(new URL(...), { type: 'module' }).
const scope = self as unknown as {
	onmessage: ((e: MessageEvent<{ file: File }>) => void) | null;
	postMessage(msg: unknown): void;
};

scope.onmessage = async e => {
	try {
		scope.postMessage(await composePsd(await e.data.file.arrayBuffer()));
	} catch {
		scope.postMessage({ kind: 'read' });
	}
};
