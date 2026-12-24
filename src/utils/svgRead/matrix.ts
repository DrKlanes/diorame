// Affine transforms of an SVG: transform lists, viewBox fitting and lengths with units.

/** x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = readonly [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `m` after `n`: n is applied first (the child's transform). */
export const multiply = (m: Matrix, n: Matrix): Matrix => [
	m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
	m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
	m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

/** How much it enlarges a length, on average over the directions. */
export const scaleOf = (m: Matrix): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || Math.hypot(m[0], m[1], m[2], m[3]) / Math.SQRT2;

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
export const numbersIn = (s: string): number[] => (s.match(NUMBER) ?? []).map(Number);

const RAD: Record<string, number> = { rad: 1, turn: Math.PI * 2, grad: Math.PI / 200 };

export function readTransform(text: string | undefined): Matrix {
	let m = IDENTITY;
	if (!text || text === 'none') return m;
	for (const [, name, args] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
		const v = numbersIn(args);
		const angle = (i: number) => {
			const unit = /[-+.\de]+\s*(rad|turn|grad)/i.exec(args.split(',')[i] ?? args)?.[1]?.toLowerCase();
			return (v[i] ?? 0) * (unit ? RAD[unit] : Math.PI / 180);
		};
		let n: Matrix = IDENTITY;
		if (name === 'matrix' && v.length >= 6) n = [v[0], v[1], v[2], v[3], v[4], v[5]];
		else if (name === 'translate') n = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
		else if (name === 'translateX') n = [1, 0, 0, 1, v[0] ?? 0, 0];
		else if (name === 'translateY') n = [1, 0, 0, 1, 0, v[0] ?? 0];
		else if (name === 'scale') n = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
		else if (name === 'scaleX') n = [v[0] ?? 1, 0, 0, 1, 0, 0];
		else if (name === 'scaleY') n = [1, 0, 0, v[0] ?? 1, 0, 0];
		else if (name === 'skewX') n = [1, 0, Math.tan(angle(0)), 1, 0, 0];
		else if (name === 'skewY') n = [1, Math.tan(angle(0)), 0, 1, 0, 0];
		else if (name === 'rotate') {
			const c = Math.cos(angle(0)), s = Math.sin(angle(0)), x = v[1] ?? 0, y = v[2] ?? 0;
			n = [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
		}
		m = multiply(m, n);
	}
	return m.every(Number.isFinite) ? m : IDENTITY;
}

const UNIT: Record<string, number> = { px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, em: 16, rem: 16, ex: 8 };

/** A length in user units; `whole` is what a percentage is taken of. */
export function readLength(text: string | undefined, whole: number, fallback: number): number {
	const m = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(%|[a-z]*)/i.exec(text ?? '');
	if (!m) return fallback;
	const n = Number(m[1]);
	const unit = m[2].toLowerCase();
	return unit === '%' ? n / 100 * whole : n * (UNIT[unit] ?? 1);
}

export type ViewBox = { x: number; y: number; w: number; h: number };

export function readViewBox(text: string | undefined): ViewBox | null {
	const v = numbersIn(text ?? '');
	return v.length === 4 && v[2] > 0 && v[3] > 0 ? { x: v[0], y: v[1], w: v[2], h: v[3] } : null;
}

/** What a viewBox does to fit a w × h window, with its preserveAspectRatio. */
export function fitViewBox(box: ViewBox, w: number, h: number, aspect: string | undefined): Matrix {
	let sx = w / box.w, sy = h / box.h;
	const rule = aspect?.trim() || 'xMidYMid';
	if (rule.startsWith('none')) return [sx, 0, 0, sy, -box.x * sx, -box.y * sy];
	sx = sy = /slice/.test(rule) ? Math.max(sx, sy) : Math.min(sx, sy);
	const at = (key: string) => (rule.includes(key + 'Min') ? 0 : rule.includes(key + 'Max') ? 1 : 0.5);
	return [sx, 0, 0, sy, (w - box.w * sx) * at('x') - box.x * sx, (h - box.h * sy) * at('Y') - box.y * sy];
}
