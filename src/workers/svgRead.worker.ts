import { openSvg } from '../utils/svgRead/svgOpen';
import type { SvgOptions } from '../utils/svgRead';

// SVG worker: turns an SVG into Blobs off the main thread. Started by utils/svgImport.ts, which also stops it if the
// file never ends. The file is only read as text: nothing in it runs and nothing it names is fetched.
const scope = self as unknown as {
	onmessage: ((e: MessageEvent<{ file: File; options: SvgOptions }>) => void) | null;
	postMessage(msg: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = async e => {
	try {
		const out = await openSvg(await e.data.file.arrayBuffer(), e.data.options);
		scope.postMessage(out, out.kind === 'ok' ? out.layers.flat().map(b => b.xy.buffer) : []);
	} catch {
		scope.postMessage({ kind: 'read' });
	}
};
