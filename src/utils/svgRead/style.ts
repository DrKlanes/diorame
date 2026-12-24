// The style of each element: presentation attributes, the sheets in <style> (Illustrator, Affinity) and the style
// attribute (Inkscape), with their inheritance. Only the properties the reader uses, and never an @import or a url()
// outside the file.
import type { XmlNode } from './xml';

/** Computed values by property name; a missing one has its initial value. */
export type Style = Readonly<Record<string, string | undefined>>;

const INHERITED = ['fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
	'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'color', 'visibility', 'clip-rule',
	'marker-start', 'marker-mid', 'marker-end', 'paint-order'] as const;
const OWN = ['opacity', 'display', 'transform', 'clip-path', 'mask', 'filter', 'mix-blend-mode', 'stop-color', 'stop-opacity',
	'mask-type', 'vector-effect'] as const;
const KNOWN = new Set<string>([...INHERITED, ...OWN]);

type Decl = { prop: string; value: string; important: boolean };
type Simple = { tag?: string; id?: string; classes: string[]; attrs: { name: string; value?: string }[]; child: boolean };
type Rule = { parts: Simple[]; weight: number; order: number; decls: Decl[] };
export type Sheet = { byKey: Map<string, Rule[]> };

const COLOR_SPACE = /^(?:color|lab|lch|oklab|oklch|color-mix)\(/i;

function readDecls(css: string): Decl[] {
	const out: Decl[] = [];
	for (const piece of css.split(/;(?![^(]*\))/)) {
		const colon = piece.indexOf(':');
		if (colon < 0) continue;
		const prop = piece.slice(0, colon).trim().toLowerCase();
		let value = piece.slice(colon + 1).trim();
		const important = /!\s*important$/i.test(value);
		if (important) value = value.replace(/!\s*important$/i, '').trim();
		// `var(--x, #f00)`: the spare value is what a file on its own shows.
		value = value.replace(/^var\(\s*--[\w-]+\s*(?:,\s*([\s\S]+))?\)$/, (_, spare?: string) => spare?.trim() ?? '');
		if (!value) continue;
		if (prop === 'marker') { for (const end of ['start', 'mid', 'end']) out.push({ prop: 'marker-' + end, value, important }); continue; }
		if (!KNOWN.has(prop)) continue;
		// Figma writes each colour twice, sRGB and then Display P3: the first is the one every app shows alike.
		if (COLOR_SPACE.test(value) && out.some(d => d.prop === prop)) continue;
		out.push({ prop, value, important });
	}
	return out;
}

/** `g.a > path#b[x="y"]`, right to left. Null when it asks for something a still file cannot answer (:hover, + , ~). */
function readSelector(text: string): Simple[] | null {
	const parts: Simple[] = [];
	let child = false;
	for (const token of text.replace(/\s*>\s*/g, ' > ').trim().split(/\s+/)) {
		if (token === '>') { child = true; continue; }
		const one: Simple = { classes: [], attrs: [], child };
		child = false;
		const rest = token.replace(/\[([\w:-]+)(?:=["']?([^"'\]]*)["']?)?\]|([.#]?)([\w\u0080-\uffff-]+|\*)/g, (_, attr, value, mark, name) => {
			if (attr) one.attrs.push({ name: attr, value });
			else if (mark === '.') one.classes.push(name);
			else if (mark === '#') one.id = name;
			else if (name !== '*') one.tag = name;
			return '';
		});
		if (rest) return null;
		parts.push(one);
	}
	return parts.length ? parts : null;
}

export function readSheet(css: string[]): Sheet {
	const byKey = new Map<string, Rule[]>();
	let order = 0;
	for (const text of css) {
		const clean = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--|-->/g, '').replace(/@(?:import|charset|namespace)[^;]*;/gi, '');
		// @media, @font-face, @keyframes: skipped whole, with their inner braces.
		const flat = clean.replace(/@[\w-]+[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
		for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const decls = readDecls(m[2]);
			if (!decls.length) continue;
			for (const sel of m[1].split(',')) {
				const parts = readSelector(sel);
				if (!parts) continue;
				let weight = 0;
				for (const p of parts) weight += (p.id ? 10000 : 0) + (p.classes.length + p.attrs.length) * 100 + (p.tag ? 1 : 0);
				const last = parts[parts.length - 1];
				const key = last.id ? '#' + last.id : last.classes.length ? '.' + last.classes[0] : last.tag ?? '*';
				const list = byKey.get(key) ?? [];
				if (!list.length) byKey.set(key, list);
				list.push({ parts, weight, order: order++, decls });
			}
		}
	}
	return { byKey };
}

const classesOf = (n: XmlNode): string[] => n.attrs.class?.split(/\s+/).filter(Boolean) ?? [];

const fits = (n: XmlNode, p: Simple): boolean => (!p.tag || p.tag === n.name) && (!p.id || p.id === n.attrs.id)
	&& p.attrs.every(a => (a.value === undefined ? n.attrs[a.name] !== undefined : n.attrs[a.name] === a.value))
	&& (!p.classes.length || (own => p.classes.every(c => own.includes(c)))(classesOf(n)));

function matches(n: XmlNode, parts: Simple[], at = parts.length - 1): boolean {
	if (!fits(n, parts[at])) return false;
	if (at === 0) return true;
	for (let up = n.parent; up; up = up.parent) {
		if (matches(up, parts, at - 1)) return true;
		if (parts[at].child) return false;
	}
	return false;
}

/** `parent`: the style inherited, which inside a <use> is that of the <use>, not that of where the piece is kept. */
export function styleOf(n: XmlNode, parent: Style, sheet: Sheet): Style {
	const out: Record<string, string | undefined> = {};
	for (const p of INHERITED) out[p] = parent[p];
	const set = (d: Decl) => {
		if (d.value === 'inherit') out[d.prop] = parent[d.prop];
		else if (d.value === 'initial' || d.value === 'unset') out[d.prop] = undefined;
		else out[d.prop] = d.value;
	};
	for (const prop of KNOWN) {
		const value = n.attrs[prop];
		if (value !== undefined && prop !== 'transform') for (const d of readDecls(prop + ':' + value)) set(d);
	}
	const rules: Rule[] = [];
	if (sheet.byKey.size) {
		const keys = ['*', n.name, ...classesOf(n).map(c => '.' + c), ...(n.attrs.id ? ['#' + n.attrs.id] : [])];
		for (const key of new Set(keys)) for (const r of sheet.byKey.get(key) ?? []) if (matches(n, r.parts)) rules.push(r);
		rules.sort((a, b) => a.weight - b.weight || a.order - b.order);
	}
	const inline = n.attrs.style ? readDecls(n.attrs.style) : [];
	for (const important of [false, true]) {
		for (const r of rules) for (const d of r.decls) if (d.important === important) set(d);
		for (const d of inline) if (d.important === important) set(d);
	}
	return out;
}
