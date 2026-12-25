// What the repair of the Fluido tap brings back in a drawing. A tap paints nothing today, so «today» is the drawing without its taps.
import { frameOf, parseDior, renderDior } from '../../src/components/strata/canvas/diorRender';
import { DRAW_FOCAL_LENGTH } from '../../src/constants/renderConstants';
import type { Shape } from '../../src/types/strataTypes';
import { fluidDot } from '../../src/utils/brushTap';
import { sample } from './sample';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const answer = $('answer'), rings = $<HTMLInputElement>('rings');
const WIDTH = 1600;

/** What does not show today: a stroke of Fluido whose ends meet. Either a tap or one that comes back to where it began. */
const isHidden = ({ brushMode, isEraser, originalPoints: o }: Shape): boolean =>
	brushMode === 'tapered' && !isEraser && !!o && o.length >= 2 && Math.hypot(o[0].x - o[o.length - 1].x, o[0].y - o[o.length - 1].y) < 0.15;

let last: ArrayBuffer | null = null;
async function show(buffer: ArrayBuffer): Promise<void> {
	last = buffer;
	const project = await parseDior(buffer);
	const shapes = project.shapes as Shape[], hidden = shapes.filter(isHidden), taps = hidden.filter(s => fluidDot(s)).length, loops = hidden.length - taps;
	const frame = frameOf(project), view = { x: 0, y: 0, w: frame.width, h: frame.height };
	const without = { ...project, shapes: shapes.filter(s => !isHidden(s)) };
	const own = frameOf(without);
	const at = { ...view, x: frame.x0 - own.x0, y: frame.y0 - own.y0 };
	const pictures = { before: await renderDior(without, { width: WIDTH, view: at }), after: await renderDior(project, { width: WIDTH, view }) };
	for (const [id, picture] of Object.entries(pictures)) {
		const canvas = $<HTMLCanvasElement>(id), ctx = canvas.getContext('2d')!, k = picture.width / frame.width;
		canvas.width = picture.width;
		canvas.height = picture.height;
		ctx.drawImage(picture, 0, 0);
		if (!rings.checked) continue;
		ctx.strokeStyle = '#e4002b';
		ctx.lineWidth = 3;
		for (const s of hidden) {
			const deep = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + s.zIndex), [p] = s.originalPoints!;
			ctx.beginPath();
			ctx.arc((p.x * deep - frame.x0) * k, (p.y * deep - frame.y0) * k, Math.max(14, (s.brushThickness || 20) * k), 0, 7);
			ctx.stroke();
		}
	}
	const count = (n: number, one: string, many: string) => n ? [`${n} ${n === 1 ? one : many}`] : [];
	const back = [...count(taps, 'punto', 'puntos'), ...count(loops, 'trazo cerrado', 'trazos cerrados')].join(' y ');
	answer.textContent = back ? `Hoy no se ven ${back}, de ${shapes.length} trazos. Con el arreglo, sí.` : 'En este dibujo no hay ninguno: se queda como está.';
}
$<HTMLInputElement>('file').onchange = async e => {
	const file = (e.target as HTMLInputElement).files?.[0];
	if (file) await show(await file.arrayBuffer()).catch(() => { answer.textContent = 'No se ha podido leer ese archivo.'; });
};
rings.onchange = () => { if (last) void show(last); };
void show(new TextEncoder().encode(JSON.stringify(sample())).buffer as ArrayBuffer);
