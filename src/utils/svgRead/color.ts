// Colours of an SVG as Diorame keeps them: #rrggbb and how opaque they are.

export type Ink = { hex: string; alpha: number };

// The 147 names of SVG, packed: name + 6 digits.
const NAMES = 'aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32';
let named: Map<string, string> | null = null;
const byName = (name: string): string | undefined => {
	if (!named) {
		named = new Map();
		const list = NAMES.split(' ');
		for (let i = 0; i < list.length; i += 2) named.set(list[i], '#' + list[i + 1]);
	}
	return named.get(name);
};

const hex2 = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
export const toHex = (r: number, g: number, b: number): string => '#' + hex2(r) + hex2(g) + hex2(b);
export const toRgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** A number from 0 to 1, or a percentage. */
export const readShare = (text: string | undefined, fallback: number): number => {
	if (text === undefined) return fallback;
	const n = parseFloat(text);
	return Number.isFinite(n) ? Math.max(0, Math.min(1, /%\s*$/.test(text) ? n / 100 : n)) : fallback;
};

/** Null: no colour (none, transparent) or one that cannot be read. */
export function readColor(text: string | undefined, current: string | undefined): Ink | null {
	const s = text?.trim().toLowerCase() ?? '';
	if (!s || s === 'none' || s === 'transparent') return null;
	if (s === 'currentcolor') return current && current.toLowerCase() !== 'currentcolor' ? readColor(current, undefined) : { hex: '#000000', alpha: 1 };
	if (s[0] === '#') {
		const h = /^#([0-9a-f]+)/.exec(s)?.[1] ?? '';
		if (h.length === 3 || h.length === 4) return { hex: '#' + [...h.slice(0, 3)].map(c => c + c).join(''), alpha: h.length === 4 ? parseInt(h[3], 16) / 15 : 1 };
		if (h.length === 6 || h.length === 8) return { hex: '#' + h.slice(0, 6), alpha: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
		return null;
	}
	const fn = /^(rgba?|hsla?|color)\(([^)]*)\)/.exec(s);
	if (fn) {
		const v = fn[2].replace(/^\s*(?:srgb|display-p3)\s/, '').split(/[\s,/]+/).filter(Boolean);
		if (v.length < 3) return null;
		const alpha = readShare(v[3], 1);
		const n = v.slice(0, 3).map(parseFloat);
		if (!n.every(Number.isFinite)) return null;
		if (fn[1].startsWith('rgb')) return { hex: toHex(...n.map((x, i) => (v[i].endsWith('%') ? x * 2.55 : x)) as [number, number, number]), alpha };
		if (fn[1] === 'color') return { hex: toHex(n[0] * 255, n[1] * 255, n[2] * 255), alpha };
		const [h, sat, li] = [((n[0] % 360) + 360) % 360, Math.min(1, n[1] / 100), Math.min(1, n[2] / 100)];
		const f = (k: number) => { const a = (k + h / 30) % 12; return 255 * (li - sat * Math.min(li, 1 - li) * Math.max(-1, Math.min(a - 3, 9 - a, 1))); };
		return { hex: toHex(f(0), f(8), f(4)), alpha };
	}
	const name = byName(s.split(/\s/)[0]);
	return name ? { hex: name, alpha: 1 } : null;
}

/** An ink of some transparency over a colour, as the solid colour it looks like. */
export function over(ink: Ink, under: string): string {
	if (ink.alpha >= 0.995) return ink.hex;
	const a = toRgb(ink.hex), b = toRgb(under);
	return toHex(...a.map((v, i) => v * ink.alpha + b[i] * (1 - ink.alpha)) as [number, number, number]);
}

/** The colour a gradient gives on average, from its stops in order. */
export function averageOf(stops: { at: number; ink: Ink }[]): Ink | null {
	if (!stops.length) return null;
	const sum = [0, 0, 0];
	let alpha = 0, whole = 0;
	const add = (ink: Ink, w: number) => { toRgb(ink.hex).forEach((v, i) => { sum[i] += v * w * ink.alpha; }); alpha += ink.alpha * w; whole += w; };
	const list = [{ at: 0, ink: stops[0].ink }, ...stops, { at: 1, ink: stops[stops.length - 1].ink }];
	for (let i = 1; i < list.length; i++) {
		const w = Math.max(0, list[i].at - list[i - 1].at) / 2;
		add(list[i - 1].ink, w); add(list[i].ink, w);
	}
	if (!whole || !alpha) return { hex: stops[0].ink.hex, alpha: 0 };
	return { hex: toHex(sum[0] / alpha, sum[1] / alpha, sum[2] / alpha), alpha: alpha / whole };
}
