// The XML of an SVG, read as plain text into a tree. Not DOMParser on purpose: an SVG is somebody else's file, and here
// nothing in it can run, be fetched or reach the page, because it never becomes a document. It also works in a worker
// and in Node, which have no DOM.
// It understands what drawing apps write: prolog, comments, CDATA, a DOCTYPE with Illustrator's namespace entities, and
// prefixed namespaces. External entities are never looked at, and an entity that names another one is left out.

export type XmlNode = {
	/** Local name, without prefix. */
	name: string;
	/** In the SVG namespace (or in none at all, which is how hand-made files come). */
	svg: boolean;
	attrs: Record<string, string>;
	children: XmlNode[];
	/** Its own text, CDATA included. */
	text: string;
	parent: XmlNode | null;
};

export class SvgFileError extends Error {}

/** Elements and nesting of a file nobody drew by hand: beyond this it is not a drawing. */
export const MAX_ELEMENTS = 200_000;
const MAX_DEPTH = 256;
const SVG_NS = 'http://www.w3.org/2000/svg';
const BASIC: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

type Entities = Map<string, string>;

const decode = (s: string, own: Entities): string => (s.includes('&')
	? s.replace(/&(#x[0-9a-f]+|#\d+|[\w.:-]+);/gi, (whole, ref: string) => {
		if (ref[0] === '#') {
			const code = /^#x/i.test(ref) ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
			return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
		}
		return BASIC[ref] ?? own.get(ref) ?? whole;
	})
	: s);

/** The internal subset's own entities. One that contains another reference or markup is left out: no expansion chains. */
function readEntities(subset: string): Entities {
	const own: Entities = new Map();
	for (const m of subset.matchAll(/<!ENTITY\s+([\w.:-]+)\s+(?:"([^"]*)"|'([^']*)')\s*>/g)) {
		const value = m[2] ?? m[3] ?? '';
		if (value.length <= 1024 && !/[&<%]/.test(value) && own.size < 256) own.set(m[1], value);
	}
	return own;
}

/** End of a tag that starts at `from`, minding the quotes. */
function tagEnd(s: string, from: number): number {
	for (let i = from; i < s.length; i++) {
		const c = s.charCodeAt(i);
		if (c === 62) return i;
		if (c === 34 || c === 39) {
			i = s.indexOf(s[i], i + 1);
			if (i < 0) break;
		}
	}
	throw new SvgFileError('unfinished tag');
}

const ATTR = /([^\s=/>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function parseXml(source: string): XmlNode {
	const s = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
	let own: Entities = new Map();
	let root: XmlNode | null = null;
	let count = 0;
	const stack: { node: XmlNode; raw: string; ns: Record<string, string> }[] = [];
	const addText = (text: string) => { if (stack.length && text) stack[stack.length - 1].node.text += text; };

	for (let i = 0; i < s.length;) {
		const lt = s.indexOf('<', i);
		if (lt < 0) break;
		if (lt > i) addText(decode(s.slice(i, lt), own));
		if (s.startsWith('<!--', lt)) {
			const end = s.indexOf('-->', lt + 4);
			if (end < 0) throw new SvgFileError('unfinished comment');
			i = end + 3;
		} else if (s.startsWith('<![CDATA[', lt)) {
			const end = s.indexOf(']]>', lt + 9);
			if (end < 0) throw new SvgFileError('unfinished CDATA');
			addText(s.slice(lt + 9, end));
			i = end + 3;
		} else if (s.startsWith('<?', lt)) {
			const end = s.indexOf('?>', lt + 2);
			if (end < 0) throw new SvgFileError('unfinished instruction');
			i = end + 2;
		} else if (s.startsWith('<!', lt)) {
			const open = s.indexOf('[', lt), gt = s.indexOf('>', lt);
			if (gt < 0) throw new SvgFileError('unfinished DOCTYPE');
			if (open >= 0 && open < gt) {
				const close = s.indexOf(']', open);
				const end = close < 0 ? -1 : s.indexOf('>', close);
				if (end < 0) throw new SvgFileError('unfinished DOCTYPE');
				own = readEntities(s.slice(open + 1, close));
				i = end + 1;
			} else i = gt + 1;
		} else if (s[lt + 1] === '/') {
			const end = s.indexOf('>', lt);
			const top = stack.pop();
			if (end < 0 || !top || s.slice(lt + 2, end).trim() !== top.raw) throw new SvgFileError('tags do not match');
			i = end + 1;
			if (!stack.length) return root!;
		} else {
			const end = tagEnd(s, lt + 1);
			const selfClosed = s[end - 1] === '/';
			const inside = s.slice(lt + 1, selfClosed ? end - 1 : end);
			const raw = /^[^\s/>]+/.exec(inside)?.[0];
			if (!raw) throw new SvgFileError('a tag without a name');
			if (++count > MAX_ELEMENTS || stack.length >= MAX_DEPTH) throw new SvgFileError('too many elements');
			const up = stack[stack.length - 1];
			let ns = up?.ns ?? {};
			const attrs: Record<string, string> = Object.create(null);
			ATTR.lastIndex = raw.length;
			for (let m = ATTR.exec(inside); m; m = ATTR.exec(inside)) {
				const name = m[1], value = decode(m[2] ?? m[3] ?? '', own);
				if (name === 'xmlns' || name.startsWith('xmlns:')) ns = { ...ns, [name.slice(6)]: value };
				// Whatever the prefix bound to xlink is called: the plain href wins if both are there.
				else if (name.endsWith(':href')) attrs.href ??= value;
				else attrs[name] = value;
			}
			const colon = raw.indexOf(':');
			const uri = ns[colon < 0 ? '' : raw.slice(0, colon)];
			const node: XmlNode = {
				name: colon < 0 ? raw : raw.slice(colon + 1),
				svg: uri === undefined ? colon < 0 || raw.startsWith('svg:') : uri === SVG_NS,
				attrs, children: [], text: '', parent: up?.node ?? null,
			};
			if (up) up.node.children.push(node);
			else if (!root) root = node;
			i = end + 1;
			if (!selfClosed) stack.push({ node, raw, ns });
			else if (!stack.length) return node;
		}
	}
	throw new SvgFileError('the file is cut short');
}
