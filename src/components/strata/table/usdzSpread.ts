// The separation control that stands on the table in Apple's viewer (usdz.ts), and what a tap on it does.
import type { Layout } from './tableLayout';
import { LOOP } from './tableFx';
import type { Marks } from './tableMarks';
import { away, solid, xform, type Flat, type Paint, type Solid, type Vec } from './usdzParts';

/** Separations offered on the table, times the one it opens with. The front layer stays; the rest move away from it. */
export const SPREADS = [0.35, 1, 2, 3.2];
/** The one it opens with. */
export const CHOSEN = 1;
/** The same layout with its layers k times as far from the front one. */
export function spreadBy(l: Layout, k: number): Layout {
	const front = Math.max(...l.planes.map(p => p.z));
	return { ...l, planes: l.planes.map(p => ({ ...p, z: front - (front - p.z) * k })) };
}

// ── The separation control: the app's segmented pill, made of card and leaning back. Each cell is one piece, its slice of
// the pill included, so nothing stands between it and the finger; a purple ring slides to the one that was tapped.
const round = (cx: number, cy: number, w: number, h: number, r: number): Flat =>
	[[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, q]) => Array.from({ length: 13 }, (_, i): [number, number] => {
		const a = (q + i / 12) * Math.PI / 2; return [cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r];
	}));
/** The part of a convex outline between two uprights. */
function between(at: Flat, a: number, b: number): Flat {
	for (const [limit, s] of [[a, 1], [b, -1]]) at = at.flatMap((p, i): Flat => {
		const q = at[(i + 1) % at.length], pin = (p[0] - limit) * s >= 0, qin = (q[0] - limit) * s >= 0, t = (limit - p[0]) / (q[0] - p[0]);
		return [...(pin ? [p] : []), ...(pin !== qin ? [[limit, p[1] + (q[1] - p[1]) * t] as [number, number]] : [])];
	});
	return at;
}
/** Three cards seen from the side, closer or further apart. */
function cards(i: number, c: number): { paint: Paint; at: Flat; up: number }[] {
	const w = c * 0.13 / 2, h = c * 0.36 / 2, lean = c * 0.04, gap = c * (0.085 + i * 0.05);
	return (['Claro', 'Gris', 'Tinta'] as const).map((paint, k) => {
		const x = (k - 1) * gap, y = (1 - k) * gap * 0.12;      // the nearest card, on the right, lies on top
		return { paint, up: 2.4 + k * 0.3, at: [[x - w, y - h - lean], [x + w, y - h + lean], [x + w, y + h + lean], [x - w, y + h - lean]] };
	});
}
/** A tap on a cell sends every layer to that separation, the ring to that cell, and brings that separation's shadow.
 *  `alive`: what has an animation of its own. */
export function buttons(l: Layout, root: string, marks: Marks | null, shadow: boolean, alive: string[]): string {
	const side = Math.max(l.width, l.height), c = Math.min(0.05, Math.max(0.024, side * 0.068)), pad = c * 0.08, N = SPREADS.length, H = c + pad * 2, W = c * N + pad * 2;
	const tilt = Math.PI / 6, C = Math.cos(tilt), S = Math.sin(tilt), edge = c * 0.025, v = H / 2 + edge;
	const z0 = Math.max(...l.planes.map(p => p.z)) + side * 0.09 + H + (marks && marks.half < side * 0.32 ? side * 0.1 : 0);
	const mid = (i: number) => [(i - (N - 1) / 2) * c, v * S, z0 - v * C];
	// Lying plane (u right, v away from the viewer and up, `up` mm off the card) → the table's axes, from the cell's middle.
	const lay = (paint: Paint, at: Flat, up: number, back = false): Solid => ({ paint, up: [0, back ? -C : C, back ? -S : S], at: (back ? [...at].reverse() : at).map(([u, w]): Vec => [u, w * S + up / 1000 * C, -w * C + up / 1000 * S]) });
	const cell = (i: number) => {
		const x = -mid(i)[0], a = i ? -c / 2 : -W, b = i < N - 1 ? c / 2 : W, rim = between(round(x, 0, W + edge * 2, H + edge * 2, H / 2 + edge), a, b);
		return solid('G', [lay('Canto', rim, 0), lay('Canto', rim, 0, true), lay('Papel', between(round(x, 0, W, H, H / 2), a, b), 0.3), ...cards(i, c).map(s => lay(s.paint, s.at, s.up))]);
	};
	const spot = round(0, 0, c, c, c / 2), inner = round(0, 0, c * 0.88, c * 0.88, c * 0.44);
	const ring = solid('G', [lay('Lavanda', inner, 1.5), ...spot.map((p, k) => { const j = (k + 1) % spot.length; return lay('Morado', [p, spot[j], inner[j], inner[k]], 1.8); })]);
	const back = (k: number) => Math.min(...spreadBy(l, k).planes.map(p => p.z));
	const parts = [
		...SPREADS.map((_, i) => xform(`Mando${i}`, mid(i), cell(i))),
		xform('Elegido', mid(CHOSEN), ring),
		...SPREADS.flatMap((k, i) => [xform(`Sitio${i}`, mid(i)), ...(marks ? [xform(`Meta${i}_Fondo`, [0, 0, back(k)])] : []), ...spreadBy(l, k).planes.map(p => xform(`Meta${i}_${p.layer}`, [0, l.height / 2, p.z]))]),
		...(shadow ? [away('SombraSi', false), away('SombraNo', true)] : []),
	];
	const start = `				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`;
	const group = (type: string, forever: boolean, names: string[]) => `rel actions = [${names.join(', ')}]
					token info:id = "Group"
					bool loops = ${forever ? 1 : 0}
					int performCount = ${forever ? 0 : 1}
					token type = "${type}"`;
	const move = (name: string, what: string, goal: string, seconds: number, ease: string) => `					def Preliminary_Action "${name}"
					{
						rel affectedObjects = <${root}/${what}>
						double duration = ${seconds}
						token easeType = "${ease}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${root}/${goal}>
					}`;
	const starts = alive.map((what, i) => `			def Preliminary_Behavior "Vida${i}"
			{
				rel triggers = [<${root}/Behaviors/Vida${i}/Empezar>]
				rel actions = <${root}/Behaviors/Vida${i}/Bucle>
				uniform bool exclusive = 0
${start}
				def Preliminary_Action "Bucle"
				{
					${group('serial', true, [`<${root}/Behaviors/Vida${i}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${root}/${what}>
						double start = 0
						double duration = ${LOOP}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`);
	// Apart from the moves, which must never wait for it: the shadow of the new separation instead of the one there was.
	const shades = !shadow ? [] : SPREADS.map((_, i) => {
		const at = `${root}/Behaviors/Sombrear${i}`;
		return `			def Preliminary_Behavior "Sombrear${i}"
			{
				rel triggers = [<${at}/Toque>]
				rel actions = <${at}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${root}/Mando${i}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${group('parallel', false, SPREADS.map((_, j) => `<${at}/Todas/Cambiar${j}>`))}
${SPREADS.map((_, j) => move(`Cambiar${j}`, `Sombra${j}`, i === j ? 'SombraSi' : 'SombraNo', 0.01, 'none')).join('\n')}
				}
			}`;
	});
	const taps = SPREADS.map((_, i) => {
		const at = `${root}/Behaviors/Separar${i}`;
		const moves: [name: string, what: string, goal: string, seconds: number][] = [
			...l.planes.map((p): [string, string, string, number] => [`Mover${p.layer}`, `Capa${p.layer}`, `Meta${i}_${p.layer}`, 0.6]),
			...(marks ? [['MoverFondo', 'MarcasFondo', `Meta${i}_Fondo`, 0.6] as [string, string, string, number]] : []),
			['Elegir', 'Elegido', `Sitio${i}`, 0.25],
		];
		return `			def Preliminary_Behavior "Separar${i}"
			{
				rel triggers = [<${at}/Toque>]
				rel actions = <${at}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${root}/Mando${i}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${group('parallel', false, moves.map(m => `<${at}/Todas/${m[0]}>`))}
${moves.map(m => move(...m, 'inout')).join('\n')}
				}
			}`;
	});
	return `${parts.join('\n')}
		def Scope "Behaviors"
		{
${[...starts, ...taps, ...shades].join('\n')}
		}`;
}
