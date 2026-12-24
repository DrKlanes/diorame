// Which layer each shape goes to. Each main group is a layer; a group that only wraps others does not count; without
// groups, everything on one. The order of the drawing is always kept: shapes left loose between two groups go between.
import type { Painted } from './walk';

type Group = { id: number; kids: Node[] };
type Node = Group | Painted;
const isGroup = (n: Node): n is Group => 'kids' in n;

/** `thin`: the groups that are only a transform. Around a single shape, they are that shape. */
function treeOf(items: readonly Painted[], thin: ReadonlySet<number>): Node[] {
	const top: Group = { id: 0, kids: [] };
	for (const item of items) {
		let at = top;
		for (const id of item.trail) {
			const last = at.kids[at.kids.length - 1];
			if (last && isGroup(last) && last.id === id) at = last;
			else { const g: Group = { id, kids: [] }; at.kids.push(g); at = g; }
		}
		at.kids.push(item);
	}
	const bare = (nodes: Node[]): Node[] => nodes.flatMap(n => {
		if (!isGroup(n)) return [n];
		n.kids = bare(n.kids);
		// Its fill and its stroke are two entries of one element.
		const single = n.kids.every(k => !isGroup(k) && k.element === (n.kids[0] as Painted).element);
		return thin.has(n.id) && single ? n.kids : [n];
	});
	return bare(top.kids);
}

const itemsOf = (n: Node): Painted[] => (isGroup(n) ? n.kids.flatMap(itemsOf) : [n]);

/** Groups that only hold groups give way to them, all the way down. */
const unwrap = (nodes: Node[]): Node[] => nodes.flatMap(n => (isGroup(n) && n.kids.every(isGroup) ? unwrap(n.kids) : [n]));

/** One entry per layer. `joined`: loose shapes go with the group below them instead of on a layer of their own. */
function split(nodes: Node[], joined: boolean): Painted[][] {
	const out: Painted[][] = [];
	let open = false;
	for (const n of nodes) {
		if (isGroup(n)) { out.push(itemsOf(n)); open = joined; }
		else if (open) out[out.length - 1].push(n);
		else { out.push([n]); open = true; }
	}
	// Loose shapes under the first group have none below: they go with it.
	if (joined && out.length > 1 && !isGroup(nodes[0])) { const [first, second, ...rest] = out; return [[...first, ...second], ...rest]; }
	return out;
}

/**
 * The layers, bottom first. When taking the wrappers apart gives more than `most`, the main groups are used as they are,
 * so a file with three named layers full of groups comes in as three. Still too many: they are returned all the same,
 * and the caller says how many there are.
 */
export function intoLayers(items: readonly Painted[], thin: ReadonlySet<number>, most: number): Painted[][] {
	let nodes = treeOf(items, thin);
	// A lone group around everything is never a layer: an artboard, a frame.
	for (let only = nodes[0]; nodes.length === 1 && isGroup(only); only = nodes[0]) nodes = only.kids;
	if (!nodes.some(isGroup)) return items.length ? [[...items]] : [];
	const inner = unwrap(nodes);
	let out: Painted[][] = [];
	for (const [list, joined] of [[inner, false], [inner, true], [nodes, false], [nodes, true]] as const) {
		out = split(list, joined);
		if (out.length <= most) break;
	}
	return out;
}
