// The bytes of an .svg or .svgz as text, and from there to Blobs (index.ts). What the worker runs, and the main thread
// when there is no worker (utils/svgImport.ts).
import { SVG_MAX_BYTES } from '../../constants/svgImport';
import { readSvg, type SvgOptions, type SvgOutcome } from './index';

/** Unzips a .svgz, stopping at the size limit: a few KB can hold gigabytes. */
async function gunzip(bytes: Uint8Array<ArrayBuffer>, limit: number): Promise<Uint8Array | null> {
	const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
	const parts: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.length;
		if (size > limit) { reader.cancel().catch(() => {}); return null; }
		parts.push(value);
	}
	const out = new Uint8Array(size);
	let at = 0;
	for (const p of parts) { out.set(p, at); at += p.length; }
	return out;
}

function decode(bytes: Uint8Array): string {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
	if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
	const head = String.fromCharCode(...bytes.subarray(0, 200));
	const named = /^\s*<\?xml[^>]*encoding\s*=\s*["']([\w.:-]+)["']/i.exec(head)?.[1];
	try { return new TextDecoder(named ?? 'utf-8').decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

export async function openSvg(buffer: ArrayBuffer, options: SvgOptions, limit = SVG_MAX_BYTES): Promise<SvgOutcome> {
	let bytes: Uint8Array | null = new Uint8Array(buffer);
	if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
		if (typeof DecompressionStream === 'undefined') return { kind: 'read' };
		try { bytes = await gunzip(new Uint8Array(buffer), limit); } catch { return { kind: 'read' }; }
		if (!bytes) return { kind: 'tooHeavy' };
	}
	return readSvg(decode(bytes), options);
}
