import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSvgText, whatIsPasted, type ClipboardGiven } from '../src/utils/clipboardRead';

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
