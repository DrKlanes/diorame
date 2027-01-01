// The pieces of the table's USDZ (usdz.ts), each as the text of its prim.
import { NEW_INTERFACE } from '../../../utils/newInterface';
import type { Layout, Placed } from './tableLayout';
import { GRUNGE_STEP, LOOP, WIGGLE_FPS, moteAt, moteTimes, wiggleAt, type Mote } from './tableFx';
import { INKS, RISE, type Marks, type Patch } from './tableMarks';
import type { Shadow } from './tableShadow';
import { INK_POSES, INK_STEP } from './tableInk';
import type { Tint } from './inkSheets';
import { blobOf, POSES } from './tableTextures';

export const n = (v: number) => Number(v.toFixed(6)).toString();
export const NUDGE = 0.0001;                   // m: the invisible corner triangles

export function mesh(p: Placed, l: Layout): string {
	const x0 = -p.w / 2, x1 = p.w / 2, y0 = -p.h / 2, y1 = p.h / 2;
	// The box all layers share, about the common centre (0, height / 2), in this mesh's own coordinates (same origin).
	const ox = p.cx, oy = p.cy - l.height / 2, X = l.width / 2, Y = l.height / 2, e = NUDGE;
	const quad = [[ox + x0, oy + y0], [ox + x1, oy + y0], [ox + x1, oy + y1], [ox + x0, oy + y1]];
	const corners = [[-X, -Y], [-X + e, -Y], [-X, -Y + e], [X, Y], [X - e, Y], [X, Y - e]];
	const pts = [...quad, ...quad, ...corners], st = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1], [0, 1], ...corners.map(() => [0, 0])];
	const normals = pts.map((_, i) => (i >= 4 && i < 8 ? '(0, 0, -1)' : '(0, 0, 1)'));
	return `def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${n(-X)}, ${n(-Y)}, 0), (${n(X)}, ${n(Y)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${pts.map(q => `(${n(q[0])}, ${n(q[1])}, 0)`).join(', ')}]
			normal3f[] normals = [${normals.join(', ')}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${st.map(q => `(${q[0]}, ${q[1]})`).join(', ')}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${p.layer}>
		}`;
}

/** A coat of grunge, or a pose of walking ink: two sheets a hair in front of the layer, one per side, so each is always drawn after it. */
export function coat(p: Placed, l: Layout, painted: string, gap: number): string {
	const ox = p.cx, oy = p.cy - l.height / 2, X = l.width / 2, Y = l.height / 2, e = NUDGE;
	return [1, -1].map(face => {
		const z = n(face * gap), quad = [[ox - p.w / 2, oy - p.h / 2], [ox + p.w / 2, oy - p.h / 2], [ox + p.w / 2, oy + p.h / 2], [ox - p.w / 2, oy + p.h / 2]];
		const pts = [...quad, [-X, -Y], [-X + e, -Y], [-X, -Y + e], [X, Y], [X - e, Y], [X, Y - e]];
		return `			def Mesh "${face > 0 ? 'Cara' : 'Dorso'}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${n(-X)}, ${n(-Y)}, ${z}), (${n(X)}, ${n(Y)}, ${z})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${face > 0 ? '0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9' : '0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8'}]
				point3f[] points = [${pts.map(q => `(${n(q[0])}, ${n(q[1])}, ${z})`).join(', ')}]
				normal3f[] normals = [${pts.map(() => `(0, 0, ${face})`).join(', ')}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${painted}>
			}`;
	}).join('\n');
}
/** Which pose is on at each step: never the same twice running, also where the loop closes. */
export function poseAt(step: number, layer: number): number {
	const steps = Math.round(LOOP / GRUNGE_STEP);
	return (step + layer + (Math.floor(step / POSES) % 2 && step < steps - POSES ? (step % POSES) : 0)) % POSES;
}
export function poseKeys(pose: number, layer: number): [number, string][] {
	const steps = Math.round(LOOP / GRUNGE_STEP), out: [number, string][] = [];
	for (let i = 0; i < steps; i++) {
		const v = poseAt(i, layer) === pose ? '(1, 1, 1)' : `(${HIDDEN}, ${HIDDEN}, ${HIDDEN})`;
		out.push([i * GRUNGE_STEP, v], [(i + 1) * GRUNGE_STEP - 1 / FPS, v]);
	}
	return out;
}
export const HIDDEN = 0.0001;

/** How far a pose of ink goes to change size, m. */
const FAR = 1000;
/**
 * The keys that show a pose of walking ink in its turn (tableInk.ts): where it is and how big. Between two keys the format glides,
 * so a pose that shrank in its place, as the grunge's do, would be seen half its size four times a second. It changes size
 * a kilometre under the table, and comes and goes in one frame. The next one is in its place before this one leaves: there is
 * never a moment without ink. At rest it waits in its place, tiny: the scene is as big as it always was.
 */
export function inkKeys(pose: number): { at: [number, string][]; size: [number, string][] } {
	const here = '(0, 0, 0)', away = `(0, ${-FAR}, 0)`, full = '(1, 1, 1)', tiny = `(${HIDDEN}, ${HIDDEN}, ${HIDDEN})`, f = 1 / FPS;
	const at: [number, string][] = [[0, here]], size: [number, string][] = [[0, pose ? tiny : full]];
	for (let i = pose; i * INK_STEP < LOOP + INK_STEP / 2; i += INK_POSES) {
		const on = (i - 0.5) * INK_STEP, off = on + INK_STEP;
		if (on > 0) { at.push([on - 2 * f, here], [on - f, away], [on, here]); size.push([on - 2 * f, tiny], [on - f, full]); }
		if (off < LOOP) { at.push([off, here], [off + f, away], [off + 2 * f, here]); size.push([off + f, full], [off + 2 * f, tiny]); }
	}
	at.push([LOOP, here]); size.push([LOOP, pose ? tiny : full]);
	return { at, size };
}

/** `color`, `alpha`: names of files, or one colour (0–255). `channel`: the one of the picture the transparency is in. */
export function material(id: string, color: string | Tint | null, alpha: string | null, channel = 'r'): string {
	const at = `/Diorama/Materiales/${id}`;
	const tex = (name: string, file: string, space: string, out: string) => `
			def Shader "${name}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${file}@
				float2 inputs:st.connect = <${at}/UV.outputs:result>
				token inputs:sourceColorSpace = "${space}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${out}
			}`;
	return `
		def Material "${id}"
		{
			token outputs:surface.connect = <${at}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${typeof color === 'string' ? `.connect = <${at}/Color.outputs:rgb>` : ` = (${(color ?? [0, 0, 0]).map(v => n(linear(v / 255))).join(', ')})`}
				float inputs:opacity${alpha ? `.connect = <${at}/Alfa.outputs:${channel}>` : ' = 1'}
				int inputs:useSpecularWorkflow = 1
				color3f inputs:specularColor = (0, 0, 0)
				float inputs:roughness = 1
				float inputs:ior = 1
				token outputs:surface
			}
			def Shader "UV"
			{
				uniform token info:id = "UsdPrimvarReader_float2"
				string inputs:varname = "st"
				float2 outputs:result
			}${typeof color === 'string' ? tex('Color', color, 'sRGB', 'float3 outputs:rgb') : ''}${alpha ? tex('Alfa', alpha, 'raw', `float outputs:${channel}`) : ''}
		}`;
}

export const FPS = 60;
export const samples = (type: string, name: string, keys: [number, string][]) => `${type} ${name}.timeSamples = { ${keys.map(([t, v]) => `${n(t * FPS)}: ${v}`).join(', ')} }`;
/** Stop motion: each pose holds until just before the next (the format only knows how to glide). */
export function wiggleKeys(index: number, side: number): [number, string][] {
	const out: [number, string][] = [];
	for (let i = 0; i < LOOP * WIGGLE_FPS; i++) {
		const w = wiggleAt(index, i), v = `(${n(w.x * side)}, ${n(w.y * side)}, 0)`;
		out.push([i / WIGGLE_FPS, v], [(i + 1) / WIGGLE_FPS - 1 / FPS, v]);
	}
	return out;
}
export const plain = (id: string, rgb: string) => `
		def Material "${id}"
		{
			token outputs:surface.connect = </Diorama/Materiales/${id}/S.outputs:surface>
			def Shader "S"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor = (${rgb})
				int inputs:useSpecularWorkflow = 1
				color3f inputs:specularColor = (0, 0, 0)
				float inputs:roughness = 1
				token outputs:surface
			}
		}`;
export const greyId = (g: number) => `Mota${Math.round(g * 255)}`;
export const linear = (g: number) => (g <= 0.04045 ? g / 12.92 : ((g + 0.055) / 1.055) ** 2.4);

export function mote(m: Mote, i: number): string {
	const k = m.outline.length, pts = [...m.outline, ...m.outline].map(([x, y]) => `(${n(x * m.r)}, ${n(y * m.r)}, 0)`);
	const fan = (o: number, back: boolean) => Array.from({ length: k - 2 }, (_, j) => (back ? [o, o + j + 2, o + j + 1] : [o, o + j + 1, o + j + 2])).flat();
	const keys = moteTimes(m).map(t => ({ t, ...moteAt(m, t === LOOP ? LOOP - 1e-6 : t) }));
	return `		def Xform "Mota${i}"
		{
			${samples('double3', 'xformOp:translate', keys.map(q => [q.t, `(${n(q.x)}, ${n(q.y)}, ${n(m.z)})`]))}
			${samples('double3', 'xformOp:scale', keys.map(q => [q.t, `(${n(q.size)}, ${n(q.size)}, ${n(q.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${n(-2 * m.r)}, ${n(-2 * m.r)}, 0), (${n(2 * m.r)}, ${n(2 * m.r)}, 0)]
				int[] faceVertexCounts = [${Array(2 * (k - 2)).fill(3).join(', ')}]
				int[] faceVertexIndices = [${[...fan(0, false), ...fan(k, true)].join(', ')}]
				point3f[] points = [${pts.join(', ')}]
				normal3f[] normals = [${pts.map((_, j) => (j < k ? '(0, 0, 1)' : '(0, 0, -1)')).join(', ')}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${greyId(m.grey)}>
			}
		}`;
}

// ── Solid shapes: the control and what is printed on the table. No transparency, sharp from any distance, always in the right
// order. One mesh each, coloured from a small chart of flat colours (`tintas.jpg`).
// The chosen one of the control: today's purple; in the new interface its ink, and the grey of what is pressed. The card, with an edge that
// is seen on a light table too.
const CHOSEN = NEW_INTERFACE ? { Papel: [253, 252, 249], Canto: [140, 139, 137], Elegido: [27, 27, 26], Fondo: [230, 228, 224] } as const : { Papel: [255, 255, 255], Canto: [212, 212, 212], Elegido: [154, 15, 249], Fondo: [241, 228, 255] } as const;
export const PAINT = { Papel: CHOSEN.Papel, Canto: CHOSEN.Canto, Tinta: [26, 26, 26], Gris: [140, 140, 140], Claro: [205, 205, 205], Elegido: CHOSEN.Elegido, Fondo: CHOSEN.Fondo, ...INKS } as const;   // design-system/tokens.ts
export type Paint = keyof typeof PAINT;
export type Vec = [number, number, number];
export type Flat = [number, number][];
export type Solid = { paint: Paint; at: Vec[]; up: Vec };
export const CHART = 4;
export function chart(): Promise<Blob> {
	const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
	Object.values(PAINT).forEach((rgb, i) => { x.fillStyle = `rgb(${rgb.join(',')})`; x.fillRect((i % CHART) * 64, Math.floor(i / CHART) * 64, 64, 64); });
	return blobOf(c, 'image/jpeg', 1);
}
/** Convex outlines, counterclockwise seen from their `up`. */
export function solid(name: string, list: Solid[]): string {
	const pts = list.flatMap(s => s.at), v3 = (p: readonly number[]) => `(${p.map(n).join(', ')})`;
	const st = (paint: Paint) => { const i = Object.keys(PAINT).indexOf(paint); return `(${((i % CHART) + 0.5) / CHART}, ${1 - (Math.floor(i / CHART) + 0.5) / CHART})`; };
	let from = 0; const faces = list.flatMap(s => { const o = from; from += s.at.length; return Array.from({ length: s.at.length - 2 }, (_, j) => [o, o + j + 1, o + j + 2]).flat(); });
	return `			def Mesh "${name}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${v3([0, 1, 2].map(a => Math.min(...pts.map(p => p[a]))))}, ${v3([0, 1, 2].map(a => Math.max(...pts.map(p => p[a]))))}]
				int[] faceVertexCounts = [${Array(faces.length / 3).fill(3).join(', ')}]
				int[] faceVertexIndices = [${faces.join(', ')}]
				point3f[] points = [${pts.map(v3).join(', ')}]
				normal3f[] normals = [${list.flatMap(s => s.at.map(() => v3(s.up))).join(', ')}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${list.flatMap(s => s.at.map(() => st(s.paint))).join(', ')}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`;
}
export const xform = (name: string, at: readonly number[], inside = '') => `		def Xform "${name}"
		{
			double3 xformOp:translate = (${at.map(n).join(', ')})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${inside}
		}`;
/** Something that can be put away: face down, where its only side is not seen, and too small to notice. There is no simpler way:
 *  «Visibility» needs an order when the scene starts, and Quick Look can give that order again each time the loop ends. */
export const away = (name: string, hidden: boolean, inside = '') => `		def Xform "${name}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${hidden ? 180 : 0}, 0, 0)
			double3 xformOp:scale = ${hidden ? '(0.01, 0.01, 0.01)' : '(1, 1, 1)'}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${inside}
		}`;
/** What is printed on the table. `y`: the table's height for whoever holds it. */
export const printed = (patches: Patch[], y = 0) => solid('Tinta', patches.map(p => ({ paint: p.ink, up: [0, 1, 0], at: p.at.map(([x, z]): Vec => [x, y + RISE[p.ink], z]) })));

// ── Pictures lying on the table: the shadow and the stamp.
export const LOW = 0.0009;   // m over the table, and over what is printed on it (marks.ts)
export function lying(name: string, material: string, at: Vec[], st: Flat): string {
	const lo = [0, 1, 2].map(a => n(Math.min(...at.map(p => p[a])))), hi = [0, 1, 2].map(a => n(Math.max(...at.map(p => p[a]))));
	return `			def Mesh "${name}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${lo.join(', ')}), (${hi.join(', ')})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${at.map(p => `(${p.map(n).join(', ')})`).join(', ')}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${st.map(p => `(${p.map(n).join(', ')})`).join(', ')}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${material}>
			}`;
}
export const cast = (s: Shadow, i: number) => lying('Mancha', `Sombra${i}`, [[s.x, LOW, s.z + s.d], [s.x + s.w, LOW, s.z + s.d], [s.x + s.w, LOW, s.z], [s.x, LOW, s.z]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
export function stampMesh(s: Marks['stamp']): string {
	const c = Math.cos(s.turn), q = Math.sin(s.turn);
	return lying('Sello', 'Sello', [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]): Vec => { const x = a * s.w / 2, z = b * s.h / 2; return [s.x + x * c + z * q, LOW + 0.0006, s.z - x * q + z * c]; }), [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
