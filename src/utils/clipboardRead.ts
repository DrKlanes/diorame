import { isPictureFile } from '../constants/imageImport';
import { isSvgFile } from '../constants/svgImport';
import { isPsdFile } from './psdImport';

// What a paste brings. Each app leaves its own thing in the clipboard; what they leave was measured with
// tools/clipboard-check (docs/copiar-pegar.md).

/** What a paste event hands over at once, with nobody asked for permission. */
export type ClipboardGiven = Pick<DataTransfer, 'types' | 'getData' | 'files'>;

export type Pasted =
	/** The text of an SVG: a normal copy in Illustrator, «Copiar como SVG» in Figma, or the code of one. */
	| { kind: 'svg'; text: string }
	/** `loose`: a picture an app left there, not a file copied in a folder. */
	| { kind: 'files'; files: File[]; loose: boolean }
	/** An SVG is there but the event does not give it: it has to be asked for. `files`: what to paste if it is refused. */
	| { kind: 'svgToAsk'; files: File[] }
	/** A normal copy in Figma: its own data, which only Figma reads. */
	| { kind: 'figma' }
	| { kind: 'text' }
	| { kind: 'unknownFiles' }
	| { kind: 'nothing' };

/**
 * Whether a text is an SVG document: what comes before its root (prologue, comments, DOCTYPE with its entities) is stepped
 * over piece by piece, so a huge text of anything else costs nothing.
 */
export function isSvgText(text: string): boolean {
	let at = 0;
	const skip = (end: string) => { const i = text.indexOf(end, at); at = i < 0 ? text.length : i + end.length; };
	while (at < text.length) {
		if (/[\s\uFEFF]/.test(text[at])) at++;
		else if (text.startsWith('<?', at)) skip('?>');
		else if (text.startsWith('<!--', at)) skip('-->');
		else if (/^<!doctype/i.test(text.slice(at, at + 9))) {
			const close = text.indexOf('>', at);
			if (close > 0 && text.slice(at, close).includes('[')) skip(']');
			skip('>');
		} else return /^<([\w.-]{1,40}:)?svg[\s/>]/i.test(text.slice(at, at + 48));
	}
	return false;
}

const isImportable = (f: File) => isPictureFile(f) || isSvgFile(f) || isPsdFile(f);

/** The vector always wins over the picture that comes with it. */
export function whatIsPasted(given: ClipboardGiven): Pasted {
	const types = [...given.types];
	const text = given.getData('text/plain');
	if (isSvgText(text)) return { kind: 'svg', text };
	const all = [...given.files], files = all.filter(isImportable);
	const vectors = files.filter(isSvgFile);
	if (vectors.length) return { kind: 'files', files: vectors, loose: false };
	if (types.includes('image/svg+xml')) return { kind: 'svgToAsk', files };
	if (files.length) return { kind: 'files', files, loose: files.length === 1 && /^image\.png$/.test(files[0].name) };
	if (all.length) return { kind: 'unknownFiles' };
	if (/\((figmeta|figma)\)/.test(given.getData('text/html'))) return { kind: 'figma' };
	return text.trim() ? { kind: 'text' } : { kind: 'nothing' };
}

/** The SVG that the event announces and does not give. The browser asks the user the first time; null if it is refused or empty. */
export async function askForSvg(): Promise<string | null> {
	try {
		for (const item of await navigator.clipboard.read()) {
			if (!item.types.includes('image/svg+xml')) continue;
			const text = await (await item.getType('image/svg+xml')).text();
			if (isSvgText(text)) return text;
		}
	} catch { /* refused, or a browser that does not read SVGs */ }
	return null;
}
