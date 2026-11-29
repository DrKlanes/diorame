/// <reference types="node" />
// Static scan behind tests/i18nParity.test.ts: finds visible text written straight into the code instead of
// going through t(), and collects the dictionary keys the code names. It parses every file (@babel/parser:
// TypeScript 7 ships no JS compiler API), so comments, class names and imports are never mistaken for text.
import { parse } from '@babel/parser';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export type Rule =
	| 'jsx-text'    // <span>Hello</span>
	| 'jsx-expr'    // <span>{on ? 'Yes' : 'No'}</span>
	| 'text-attr'   // title="…", aria-label="…", tooltip="…"
	| 'text-name'   // { label: '…' }, const title = '…'
	| 'ui-call'     // toast('…'), window.confirm('…'), el.textContent = '…', ctx.fillText('…')
	| 'raw-error'   // toast(…, { description: err.message })
	| 'lang-branch' // language === 'es' ? 'Hola' : 'Hello'
	| 'browser-locale' // n.toLocaleString(): the browser's language, not the one chosen in the app
	| 'prose';      // any other string that reads as a sentence

export type Finding = { rule: Rule; line: number; text: string };

export type Scan = {
	findings: Finding[];
	/** Keys the code names whole: t('a.b'), labelKey: 'a.b', or any literal shaped like a key of a known namespace. */
	keys: { key: string; line: number }[];
	/** Fixed start of a built key: t(`a.b.${x}`) → 'a.b.' */
	prefixes: { prefix: string; line: number }[];
	/** Literal values of `shortcut` attributes and properties. */
	shortcuts: { text: string; line: number }[];
};

type Node = any;

const TEXT_ATTRS = new Set(['title', 'alt', 'placeholder', 'aria-label', 'aria-description', 'aria-valuetext',
	'aria-roledescription', 'aria-placeholder', 'ariaLabel', 'label', 'tooltip', 'description', 'header',
	'subtitle', 'heading', 'hint', 'text', 'caption', 'message', 'badge', 'content']);
const TEXT_NAME = /^(label|title|tooltip|placeholder|description|message|caption|hint|heading|subtitle|header|text|alt|ariaLabel|aria-label)$|(Label|Title|Tooltip|Placeholder|Message|Caption|Hint)$/;
const DOM_TEXT_PROPS = new Set(['textContent', 'innerText', 'title', 'placeholder', 'alt', 'ariaLabel']);
/** Not text on their own: units and format names, and the brand. */
const NEUTRAL = /\b(px|mm|cm|ms|fps|ppi|dpi|MB|KB|Diorame|PNG|SVGZ?|GIF|MP4|ZIP|JSON)\b/g;
const HAS_LETTERS = /\p{L}{2,}/u;
/** Markup, URLs, paths, colours and CSS functions are never prose. */
const NOT_TEXT = /^\s*(<|https?:|mailto:|data:|\/|\.\/|#[0-9a-f]{3,8}$|rgba?\(|var\(|url\()/i;
const SPANISH = /[áéíóúñ¿¡«»]/i;
const SENTENCE = /^[^\p{L}]*\p{Lu}[\p{L}'’]*[\s,:]+\p{Ll}*\p{L}{2,}/u;
/** Attributes and properties whose strings are code: class lists and style values. */
const CODE_NAME = /^(className|class|style|d|transform|viewBox|rel|sizes|allow|src|href|font|fontFamily|family|transition|boxShadow|border\w*|background\w*|filter|animation|clipPath|maskImage|WebkitMaskImage|gridTemplateColumns|inset|outline)$/;

export const isVisibleText = (s: string): boolean => !NOT_TEXT.test(s) && HAS_LETTERS.test(s.replace(NEUTRAL, ''));

const memberName = (n: Node): string => n?.type === 'Identifier' || n?.type === 'JSXIdentifier' ? n.name
	: n?.type === 'StringLiteral' ? n.value
	: n?.type === 'JSXNamespacedName' ? `${n.namespace.name}:${n.name.name}` : '';

const calleeName = (n: Node): string => n?.type === 'Identifier' ? n.name
	: n?.type === 'MemberExpression' || n?.type === 'OptionalMemberExpression' ? `${calleeName(n.object)}.${memberName(n.property)}` : '';

const each = (n: Node, visit: (child: Node) => void): void => {
	for (const k of Object.keys(n)) {
		if (k === 'loc' || k.endsWith('Comments')) continue;
		const v = n[k];
		if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') visit(c); }
		else if (v && typeof v.type === 'string') visit(v);
	}
};

/** The string literals an expression can evaluate to. Calls are not followed: t('key') returns a translation. */
const leaves = (n: Node, out: { node: Node; text: string }[] = []): { node: Node; text: string }[] => {
	if (!n) return out;
	switch (n.type) {
		case 'StringLiteral': out.push({ node: n, text: n.value }); break;
		case 'TemplateLiteral':
			for (const q of n.quasis) out.push({ node: q, text: q.value.cooked ?? q.value.raw });
			for (const e of n.expressions) leaves(e, out);
			break;
		case 'ConditionalExpression': leaves(n.consequent, out); leaves(n.alternate, out); break;
		case 'LogicalExpression': if (n.operator !== '&&') leaves(n.left, out); leaves(n.right, out); break;
		case 'BinaryExpression': if (n.operator === '+') { leaves(n.left, out); leaves(n.right, out); } break;
		case 'SequenceExpression': leaves(n.expressions[n.expressions.length - 1], out); break;
		case 'TSAsExpression': case 'TSSatisfiesExpression': case 'TSNonNullExpression': case 'ParenthesizedExpression': leaves(n.expression, out); break;
	}
	return out;
};

const comparesLanguage = (n: Node): boolean => n?.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)
	&& [n.left, n.right].some(s => s.type === 'StringLiteral' && (s.value === 'es' || s.value === 'en'));

const usesBrowserLocale = (arg: Node): boolean => !arg || (arg.type === 'Identifier' && arg.name === 'undefined');

const errorMessages = (n: Node, out: Node[] = []): Node[] => {
	if ((n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression') && memberName(n.property) === 'message') out.push(n);
	each(n, c => { errorMessages(c, out); });
	return out;
};

export function scanSource(code: string, namespaces: ReadonlySet<string>): Scan {
	const ast: Node = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
	const scan: Scan = { findings: [], keys: [], prefixes: [], shortcuts: [] };
	// A literal is reported once, by the first (most specific) rule that reaches it: parents are visited first.
	const judged = new Set<Node>();
	const line = (n: Node): number => n.loc.start.line;
	const report = (rule: Rule, node: Node, text: string) => {
		if (judged.has(node)) return;
		judged.add(node);
		if (isVisibleText(text)) scan.findings.push({ rule, line: line(node), text: text.trim() });
	};
	const reportLeaves = (rule: Rule, expr: Node) => { for (const l of leaves(expr)) report(rule, l.node, l.text); };
	/** A key where text goes (labelKey, tooltipKey) is not literal text. */
	const isKey = (s: string) => /^[a-z]+(\.[A-Za-z0-9-]+)+$/.test(s) && namespaces.has(s.split('.')[0]);
	const noteKey = (node: Node, s: string) => { if (isKey(s)) scan.keys.push({ key: s, line: line(node) }); };

	const visit = (n: Node, inCode: boolean): void => {
		if (/^TS(?!AsExpression|SatisfiesExpression|NonNullExpression|TypeAssertion|InstantiationExpression|EnumDeclaration|EnumMember|ModuleDeclaration|ModuleBlock|ParameterProperty|ExportAssignment)/.test(n.type)) return;
		if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration') return;
		let code_ = inCode;
		switch (n.type) {
			case 'JSXText':
				report('jsx-text', n, n.value);
				break;
			case 'JSXElement': case 'JSXFragment':
				for (const c of n.children) if (c.type === 'JSXExpressionContainer') reportLeaves('jsx-expr', c.expression);
				break;
			case 'JSXAttribute': {
				const name = memberName(n.name);
				const value = n.value?.type === 'JSXExpressionContainer' ? n.value.expression : n.value;
				if (name === 'shortcut') for (const l of leaves(value)) { judged.add(l.node); scan.shortcuts.push({ text: l.text, line: line(l.node) }); }
				else if (TEXT_ATTRS.has(name)) for (const l of leaves(value)) { if (!isKey(l.text)) report('text-attr', l.node, l.text); }
				if (CODE_NAME.test(name)) code_ = true;
				break;
			}
			case 'ObjectProperty': {
				const name = n.computed ? '' : memberName(n.key);
				if (name === 'shortcut') for (const l of leaves(n.value)) { judged.add(l.node); scan.shortcuts.push({ text: l.text, line: line(l.node) }); }
				else if (TEXT_NAME.test(name)) for (const l of leaves(n.value)) { if (!isKey(l.text)) report('text-name', l.node, l.text); }
				if (CODE_NAME.test(name)) code_ = true;
				// An object key is a name, not text.
				if (n.key.type === 'StringLiteral') judged.add(n.key);
				break;
			}
			case 'VariableDeclarator':
				if (n.id.type === 'Identifier') {
					if (TEXT_NAME.test(n.id.name)) for (const l of leaves(n.init)) { if (!isKey(l.text)) report('text-name', l.node, l.text); }
					if (/(class|style|cls|shader|glsl)/i.test(n.id.name)) code_ = true;
				}
				break;
			case 'AssignmentExpression':
				if (n.left.type === 'MemberExpression' && DOM_TEXT_PROPS.has(memberName(n.left.property))) reportLeaves('ui-call', n.right);
				break;
			case 'NewExpression':
				if (/^Intl\.\w+Format$/.test(calleeName(n.callee)) && usesBrowserLocale(n.arguments[0])) scan.findings.push({ rule: 'browser-locale', line: line(n), text: calleeName(n.callee) });
				// Messages of thrown errors are for the console and for callers: showing one is what raw-error catches.
				if (/(Error|Exception)$/.test(calleeName(n.callee))) code_ = true;
				break;
			case 'CallExpression': case 'OptionalCallExpression': {
				const callee = calleeName(n.callee);
				const args: Node[] = n.arguments;
				if (callee === 't' || callee === 'tRef.current') {
					for (const l of leaves(args[0])) {
						judged.add(l.node);
						if (args[0].type === 'TemplateLiteral' && args[0].expressions.length) continue;
						scan.keys.push({ key: l.text, line: line(l.node) });
					}
					if (args[0]?.type === 'TemplateLiteral' && args[0].expressions.length) scan.prefixes.push({ prefix: args[0].quasis[0].value.cooked, line: line(args[0]) });
				}
				if (/^console\./.test(callee)) code_ = true;
				if (/\.toLocale(Date|Time)?String$|^Intl\.\w+Format$/.test(callee) && usesBrowserLocale(args[0])) scan.findings.push({ rule: 'browser-locale', line: line(n), text: callee });
				if (/^toast(\.\w+)?$/.test(callee)) {
					if (args[0]) reportLeaves('ui-call', args[0]);
					for (const a of args) for (const m of errorMessages(a)) scan.findings.push({ rule: 'raw-error', line: line(m), text: calleeName(m) });
				}
				if (/^(window\.)?(alert|confirm|prompt)$/.test(callee) && args[0]) reportLeaves('ui-call', args[0]);
				if (/\.(fillText|strokeText)$/.test(callee) && args[0]) reportLeaves('ui-call', args[0]);
				if (/\.setAttribute$/.test(callee) && args[0]?.type === 'StringLiteral' && TEXT_ATTRS.has(args[0].value) && args[1]) reportLeaves('ui-call', args[1]);
				break;
			}
			case 'ConditionalExpression':
				if (comparesLanguage(n.test)) {
					// 'es-ES' / 'en-US' are locale codes handed to Intl.
					for (const l of leaves(n)) if (!/^[a-z]{2}-[A-Z]{2}$/.test(l.text)) report('lang-branch', l.node, l.text);
				}
				break;
			case 'StringLiteral': case 'TemplateElement': {
				const s: string = n.type === 'StringLiteral' ? n.value : (n.value.cooked ?? n.value.raw);
				if (!judged.has(n)) noteKey(n, s);
				if (!code_ && !judged.has(n) && s.length <= 300 && (SENTENCE.test(s.replace(NEUTRAL, 'x')) || (SPANISH.test(s) && HAS_LETTERS.test(s)))) report('prose', n, s);
				break;
			}
		}
		each(n, c => visit(c, code_));
	};
	visit(ast.program, false);
	return scan;
}

/** Every .ts / .tsx under `root`, as paths relative to it with forward slashes. */
export function sourceFiles(root: string): string[] {
	const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
		e.isDirectory() ? walk(join(dir, e.name))
			: /\.tsx?$/.test(e.name) && !/\.d\.ts$/.test(e.name) ? [relative(root, join(dir, e.name)).replace(/\\/g, '/')] : []);
	return walk(root).sort();
}

export const readSource = (root: string, file: string): string => readFileSync(join(root, file), 'utf8');

/** The keys written in a dictionary file, repeats included (an object literal silently keeps the last one). */
export function dictionaryKeys(code: string): string[] {
	const ast: Node = parse(code, { sourceType: 'module', plugins: ['typescript'] });
	const keys: string[] = [];
	const visit = (n: Node): void => {
		if (n.type === 'ObjectProperty' && n.key.type === 'StringLiteral') keys.push(n.key.value);
		each(n, visit);
	};
	visit(ast.program);
	return keys;
}
