// What a .dior may say, field by field: LOAD_PROJECT reads files that can come from someone else («Enviar al
// móvil», «Compartir → Diorame»). Anything Diorame itself ever wrote passes through untouched.
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { GRADIENT_DEFAULTS, LIGHT_REACH } from '../constants/palette';
import type { LayerGradParams } from '../types/strataTypes';
import { isShapeNodes } from './originalNodes';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A number inside its range; a number outside it, the nearest end; anything else, the fallback. JSON can carry an
 *  Infinity: `1e999`. */
export const numberIn = (v: unknown, min: number, max: number, fallback: number): number =>
	(isNumber(v) ? Math.min(max, Math.max(min, v)) : fallback);

/** A colour, as a string that can go into an attribute: the SVG export writes it as it is. */
export const safeColor = (v: unknown): string => (typeof v === 'string' && /^[#\w(),.%\s-]{1,64}$/.test(v) ? v : '#000000');

/** The layer plane a depth belongs to, counted as the rest of the app counts it. Every plane costs a pass of its own, and
 *  a file could name one per shape: there are MAX_LAYERS. A depth that is a plane already comes back as it was. */
export function planeOf(z: number): number {
	const index = Math.min(MAX_LAYERS - 1, Math.round(Math.abs(z / BASE_DEPTH_STEP)));
	const plane = index * -BASE_DEPTH_STEP || 0;
	return z === plane ? z : plane;
}

/** The numbers of a settings object that came as something else go back to their defaults; the rest is left alone. */
export function numbersOr<T extends object>(value: T, defaults: object): T {
	const out = { ...value } as Record<string, unknown>;
	for (const [key, usual] of Object.entries(defaults)) if (typeof usual === 'number' && !isNumber(out[key])) out[key] = usual;
	return out as T;
}

/** The gradient of a layer. What is not on, or not well said, is left out: a file from before v3.62.0 comes back as it was. */
export function gradientFrom(v: object): LayerGradParams {
	const { whole, radial, lightX, lightY, ...rest } = numbersOr({ ...GRADIENT_DEFAULTS, ...v }, GRADIENT_DEFAULTS) as LayerGradParams;
	const isLit = isNumber(lightX) && isNumber(lightY), over = isLit ? Math.max(1, Math.hypot(lightX, lightY) / LIGHT_REACH) : 1;
	return { ...rest, ...(whole === true && { whole }), ...(radial === true && { radial }), ...(isLit && { lightX: lightX / over, lightY: lightY / over }) };
}

/** The optional fields of a shape that the painters use without asking: a damaged one goes and the shape stays. */
export function dropBadFields(shape: Record<string, unknown>): void {
	const keep = (field: string, ok: (v: any) => boolean) => { if (field in shape && !ok(shape[field])) delete shape[field]; };
	keep('text', v => typeof v === 'string');
	keep('fontSize', v => isNumber(v) && v > 0 && v <= 1e5);
	keep('rotation', isNumber);
	keep('brushThickness', v => isNumber(v) && v > 0);
	keep('nodes', isShapeNodes);
	keep('inkClean', v => v === true);
	keep('seenLight', v => v === true);
	keep('textMatrix', v => Array.isArray(v) && v.length === 4 && v.every(n => isNumber(n) && Math.abs(n) <= 1e4) && Math.abs(v[0] * v[3] - v[1] * v[2]) > 1e-12);
}
