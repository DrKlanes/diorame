import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../src/i18n/dictionaries/en';
import { es } from '../src/i18n/dictionaries/es';
import { askForClipboard, isSvgText, whatIsPasted, type ClipboardGiven } from '../src/utils/clipboardRead';
import { shortNotices } from '../src/utils/shortNotices';

// What each app left in the clipboard, as measured with tools/clipboard-check on 24 Dec 2026 (docs/copiar-pegar.md).
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>';
const png = (name = 'image.png') => new File([new Uint8Array(8)], name, { type: 'image/png' });
const given = (data: Record<string, string>, files: File[] = []): ClipboardGiven => ({
	types: [...Object.keys(data), ...(files.length ? ['Files'] : [])],
	getData: type => data[type] ?? '',
	files: files as unknown as FileList,
});

describe('isSvgText', () => {
	it('knows an SVG by its root, whatever comes before it', () => {
		for (const name of ['illustrator', 'figma', 'inkscape', 'affinity']) {
			expect(isSvgText(readFileSync(`tests/fixtures/svg/${name}.svg`, 'utf8')), name).toBe(true);
		}
		expect(isSvgText(`\uFEFF\n<?xml version="1.0"?>\n<!-- Generator: <svg> -->\n${SVG}`)).toBe(true);
		expect(isSvgText(`<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd" [\n<!ENTITY ns "http://a.b/>">\n]>${SVG}`)).toBe(true);
		expect(isSvgText('<svg:svg xmlns:svg="http://www.w3.org/2000/svg"/>')).toBe(true);
	});

	it('and nothing else is one', () => {
		for (const text of ['', '   ', 'hola', '<svgfoo>', '<div><svg></svg></div>', '<!-- <svg> ', '<?xml version="1.0"?>', 'mira: <svg></svg>', '<html>']) expect(isSvgText(text), text).toBe(false);
	});

	it('a long text costs nothing', () => {
		const t = performance.now();
		expect(isSvgText('<!-- '.repeat(400_000))).toBe(false);
		expect(isSvgText('<!-- a -->'.repeat(200_000))).toBe(false);
		expect(isSvgText('<!DOCTYPE '.repeat(200_000))).toBe(false);
		expect(isSvgText('<!DOCTYPE>'.repeat(200_000))).toBe(false);
		expect(performance.now() - t).toBeLessThan(1500);
	});
});

describe('whatIsPasted', () => {
	it('Illustrator, a normal copy: the SVG in the text wins over the picture that comes with it', () => {
		expect(whatIsPasted(given({ 'text/plain': SVG, 'image/svg+xml': '' }, [png()]))).toEqual({ kind: 'svg', text: SVG });
	});

	it('Figma: «Copiar como SVG» is vector, a normal copy is only its own', () => {
		expect(whatIsPasted(given({ 'text/plain': SVG }))).toEqual({ kind: 'svg', text: SVG });
		expect(whatIsPasted(given({ 'text/plain': 'Título', 'text/html': '<span data-metadata="<!--(figmeta)eyJ(/figmeta)-->"></span>' }))).toEqual({ kind: 'figma' });
	});

	it('a picture with nothing else: from an app, and from a folder', () => {
		const loose = png(), file = png('logo.png');
		expect(whatIsPasted(given({}, [loose]))).toEqual({ kind: 'files', files: [loose], loose: true });
		expect(whatIsPasted(given({}, [file]))).toEqual({ kind: 'files', files: [file], loose: false });
	});

	it('files of a folder: all of them, whatever they are; next to an SVG file, the loose picture of it is not one', () => {
		const svg = new File([SVG], 'DMK.svg', { type: 'image/svg+xml' });
		const a = png('a.png'), pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
		expect(whatIsPasted(given({}, [a, svg, pdf]))).toEqual({ kind: 'files', files: [a, svg, pdf], loose: false });
		expect(whatIsPasted(given({}, [svg, png()]))).toEqual({ kind: 'files', files: [svg], loose: false });
	});

	it('an SVG that is announced and not given is asked for, with the picture at hand', () => {
		const picture = png();
		expect(whatIsPasted(given({ 'image/svg+xml': '' }, [picture]))).toEqual({ kind: 'svgToAsk', files: [picture] });
	});

	it('text, and nothing at all (Photoshop, a layer with transparency)', () => {
		expect(whatIsPasted(given({ 'text/plain': 'hola' }))).toEqual({ kind: 'text' });
		expect(whatIsPasted(given({ 'text/plain': ' \n' }))).toEqual({ kind: 'nothing' });
		expect(whatIsPasted(given({}))).toEqual({ kind: 'nothing' });
	});
});

describe('askForClipboard', () => {
	afterEach(() => vi.unstubAllGlobals());
	const item = (data: Record<string, string>) => ({ types: Object.keys(data), getType: async (type: string) => new Blob([data[type]], { type }) });
	const holds = (read: () => Promise<unknown>) => vi.stubGlobal('navigator', { clipboard: { read } });

	it('asks at once, within the tap, and makes of it what a paste event would', async () => {
		let asked = 0;
		holds(async () => { asked++; return [item({ 'text/plain': SVG, 'image/png': 'x' })]; });
		const given = askForClipboard();
		expect(asked).toBe(1);
		expect(await given).toEqual({ kind: 'svg', text: SVG });
	});

	it('an SVG that is only there as an image; a picture; several; a normal copy in Figma; text; nothing', async () => {
		const pasted = async (...items: object[]) => { holds(async () => items); return askForClipboard(); };
		expect(await pasted(item({ 'image/svg+xml': SVG, 'image/png': 'x' }))).toEqual({ kind: 'svg', text: SVG });
		expect(await pasted(item({ 'text/html': '<img>', 'image/png': 'x' }))).toMatchObject({ kind: 'files', loose: true, files: [{ name: 'image.png', type: 'image/png' }] });
		expect(await pasted(item({ 'image/png': 'x' }), item({ 'image/png': 'y' }))).toMatchObject({ kind: 'files', loose: false, files: [{}, {}] });
		expect(await pasted(item({ 'text/plain': 'Título', 'text/html': '<span data-metadata="<!--(figmeta)eyJ(/figmeta)-->"></span>' }))).toEqual({ kind: 'figma' });
		expect(await pasted(item({ 'text/plain': 'hola' }))).toEqual({ kind: 'text' });
		expect(await pasted()).toEqual({ kind: 'nothing' });
	});

	it('refused or closed, null; with nothing a page may read, nothing', async () => {
		const failing = async (error: unknown) => { holds(async () => { throw error; }); return askForClipboard(); };
		expect(await failing(new DOMException('no', 'NotAllowedError'))).toBeNull();
		expect(await failing(new DOMException('no', 'AbortError'))).toBeNull();
		expect(await failing(new TypeError('no'))).toBeNull();
		expect(await failing(new DOMException('no', 'DataError'))).toEqual({ kind: 'nothing' });
	});
});

describe('shortNotices', () => {
	it.each([['en', en], ['es', es]] as const)('%s: short, and with no other app by its name', (_, words) => {
		const t = shortNotices(key => words[key as keyof typeof words]);
		for (const key of Object.keys(words).filter(k => /^toast\.(copy|paste|svg|image)\.(?!lost\.)/.test(k))) {
			expect(t(key), key).not.toMatch(/Figma|Illustrator|Photoshop|Affinity/);
			expect(t(key).length, key).toBeLessThan(60);
		}
		expect(t('toast.copy.doneTitle')).toBe(words['toast.copy.doneTitle']);
		expect(t('toast.copy.doneDesc')).toBe('');
	});
});
