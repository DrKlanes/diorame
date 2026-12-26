// The drawing as a USDZ for AR Quick Look (iPhone and iPad): a textured rectangle per layer. No DOM of the interface and no
// three.js here: an app of its own (Capacitor) can hand the same file to its native viewer.
//
// Order of what is transparent. Quick Look does not sort pixels: it sorts objects by the distance from their CENTRE to the
// camera. With cut-outs of different sizes that fails (a large layer behind can have its centre closer). Here every layer
// has the same box and the same centre in X and Y (two invisible triangles in the corners open it), so the distance depends
// on the depth alone and the order is right from any side.
//
// The back is another face, turned round, and not `doubleSided`: it has failed in several versions of iPadOS.
// Colour: the picture as emission over black, no shine: it looks the same in any light.
// Transparency: the alpha in a picture of its own and WITHOUT a threshold (not even 0): the one of six recipes Moisés chose on
// his iPad (22 Dec 2026), smooth fades and a clean hole. With a MaterialX material in front and threshold 0 it came out opaque.
//
// The format only knows how to glide: what changes at once (wiggle) takes two keys running.
//
// Without buttons Quick Look plays the file's animation by itself. With them (`Preliminary_Behavior`) it does NOT (seen on his
// iPad the same day): a behaviour at the start of the scene sets each animation going, for ever.
//
// Transparent pieces cover (they write depth): two stains at almost the same height erase each other depending on which is
// painted first. That is why ONE shadow shows, the one of the separation at that moment, and not one per layer.
import type { Layout, Placed } from './tableLayout';
import type { LayerFiles } from './tableTextures';
import { channelOf, slotOf, STILL } from './inkSplit';
import { INK_POSES } from './tableInk';
import { LOOP, type Mote } from './tableFx';
import { marksOf } from './tableMarks';
import type { Shadow } from './tableShadow';
import { blobOf, greyOf } from './tableTextures';
import { drop } from './bakeTable';
import { usdzOf } from './usdzZip';
import { FPS, away, cast, chart, coat, greyId, inkKeys, linear, material, mesh, mote, n, plain, poseKeys, printed, samples, stampMesh, wiggleKeys, xform } from './usdzParts';
import { SPREADS } from '../../../utils/tablePick';
import { buttons, spreadBy } from './usdzSpread';

export type UsdzExtras = { wiggle: boolean; motes: Mote[]; /** The control that spreads the layers, and which of SPREADS it opens with. */
	buttons: boolean; opensAt: number; /** Crop marks and the rest that is printed on the table; the symbol's stamp, when its picture could be loaded. */
	marks: boolean; stamp: { color: Blob; alpha: Blob } | null; shadow: ((k: number) => Shadow) | null; layerIndex: (layer: number) => number };

export async function buildUsdz(files: readonly LayerFiles[], l: Layout, x: UsdzExtras): Promise<Blob> {
	const side = Math.max(l.width, l.height), stirs = x.wiggle || files.some(f => f.dirt.length || f.ink), moves = stirs || x.motes.length > 0;
	const shadows = x.shadow ? (x.buttons ? SPREADS.map(x.shadow) : [x.shadow(1)]) : [];
	const marks = x.marks ? marksOf(l) : null;
	const opens = x.buttons ? spreadBy(l, SPREADS[x.opensAt]) : l, back = Math.min(...opens.planes.map(p => p.z));
	const zs = l.planes.map(p => p.z).sort((a, b) => a - b), step = Math.min(0.004, ...zs.slice(1).map((z, i) => z - zs[i]).filter(d => d > 0)), gap = Math.max(0.0002, step * 0.25 * SPREADS[0]);
	// The ink and, a hair in front, its grunge: they wiggle together. Between the two, the poses of ink that walks, one coat to a colour.
	const coats = (p: Placed) => Math.max(1, files[p.layer].ink!.tints.length), inkId = (p: Placed, pose: number, ink: number) => `Tinta${p.layer}_${pose}${ink ? `_${ink}` : ''}`;
	const walk = (p: Placed, pose: number) => { const { at, size } = inkKeys(pose); return `
		def Xform "Tinta${pose}"
		{
			${samples('double3', 'xformOp:translate', at)}
			${samples('double3', 'xformOp:scale', size)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Array.from({ length: coats(p) }, (_, ink) => (ink ? `			def Xform "Encima"
			{
${coat(p, l, inkId(p, pose, ink), gap * 2 / 3)}
			}` : coat(p, l, inkId(p, pose, ink), gap / (coats(p) + 1)))).join('\n')}
		}`; };
	const poses = Array.from({ length: INK_POSES }, (_, i) => i);
	const sheet = (p: Placed) => (files[p.layer].color ? mesh(p, l) : '') + (files[p.layer].ink ? poses.map(pose => walk(p, pose)).join('') : '') + files[p.layer].dirt.map((_, pose) => `
		def Xform "Grunge${pose}"
		{
			${samples('double3', 'xformOp:scale', poseKeys(pose, p.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${coat(p, l, `Grunge${p.layer}_${pose}`, gap)}
		}`).join('');
	// Without the control the file is a plain one. With it, the scene structure Quick Look expects for taps.
	const root = x.buttons ? '/Diorama/Scenes/Scene' : '/Diorama';
	const body = `${opens.planes.map(p => `	def Xform "Capa${p.layer}"
	{
		double3 xformOp:translate = (0, ${n(l.height / 2)}, ${n(p.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${stirs ? `def Xform "Wiggle"
		{
			${x.wiggle ? samples('double3', 'xformOp:translate', wiggleKeys(x.layerIndex(p.layer), side)) : 'double3 xformOp:translate = (0, 0, 0)'}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${sheet(p)}
		}` : mesh(p, l)}
${marks ? printed(marks.tick, -l.height / 2) : ''}
	}`).join('\n')}
${x.motes.length ? xform('Motas', [0, 0, 0], x.motes.map(mote).join('\n')) : ''}
${shadows.map((s, i) => away(`Sombra${i}`, x.buttons && i !== x.opensAt, cast(s, i))).join('\n')}
${marks ? xform('MarcasFrente', [0, 0, 0], printed(marks.front) + (x.stamp ? '\n' + stampMesh(marks.stamp) : '')) + '\n' + xform('MarcasFondo', [0, 0, back], printed(marks.back)) : ''}
${x.buttons ? buttons(l, root, marks, shadows.length > 0, x.opensAt, [...(stirs ? l.planes.map(p => `Capa${p.layer}/Wiggle`) : []), ...(x.motes.length ? ['Motas'] : [])]) : ''}`;
	const inks = (p: Placed) => {
		const { color, alpha, ink } = files[p.layer], from = (slot: number) => { const { pack, channel } = channelOf(slot); return [`tinta${p.layer}_${pack}.png`, 'rgb'[channel]] as const; };
		if (!ink) return material(`M${p.layer}`, `color${p.layer}.jpg`, alpha ? `alfa${p.layer}.png` : null);
		return (color ? material(`M${p.layer}`, color instanceof Blob ? `color${p.layer}.jpg` : color, ...from(STILL)) : '') + poses.flatMap(pose => (ink.colors ? [`tinta${p.layer}_color${pose}.jpg`] : ink.tints).map((color, i) => material(inkId(p, pose, i), color, ...from(slotOf(i, pose))))).join('');
	};
	const usda = `#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${moves ? `
	startTimeCode = 0
	endTimeCode = ${LOOP * FPS}
	timeCodesPerSecond = ${FPS}
	framesPerSecond = ${FPS}` : ''}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${l.planes.map(inks).join('')}${[...new Set(x.motes.map(m => m.grey))].map(g => plain(greyId(g), Array(3).fill(n(linear(g))).join(', '))).join('')}${l.planes.flatMap(p => files[p.layer].dirt.map((_, i) => material(`Grunge${p.layer}_${i}`, null, `grunge${p.layer}_${i}.jpg`))).join('')}${shadows.map((_, i) => material(`Sombra${i}`, null, `sombra${i}.png`)).join('')}${marks && x.stamp ? material('Sello', 'sello.jpg', 'sello.png') : ''}${marks || x.buttons ? material('Tintas', 'tintas.jpg', null) : ''}
	}
${x.buttons ? `	def Scope "Scenes" (
		kind = "sceneLibrary"
	)
	{
		def Xform "Scene" (
			prepend apiSchemas = ["Preliminary_AnchoringAPI"]
			customData = {
				bool preliminary_collidesWithEnvironment = 0
				string sceneName = "Scene"
			}
			sceneName = "Scene"
		)
		{
			token preliminary:anchoring:type = "plane"
			token preliminary:planeAnchoring:alignment = "horizontal"
${body}
		}
	}` : body}
}
`;
	const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
	const out: [string, Uint8Array][] = [['diorama.usda', new TextEncoder().encode(usda)]];
	for (const p of l.planes) {
		const { color, alpha: a, ink } = files[p.layer];
		if (color instanceof Blob) out.push([`texturas/color${p.layer}.jpg`, await bytes(color)]);
		for (const [i, pack] of (ink?.packs ?? []).entries()) out.push([`texturas/tinta${p.layer}_${i}.png`, await bytes(pack)]);
		for (const [i, c] of (ink?.colors ?? []).entries()) out.push([`texturas/tinta${p.layer}_color${i}.jpg`, await bytes(c)]);
		if (a) out.push([`texturas/alfa${p.layer}.png`, await bytes(a)]);
		for (const [i, d] of files[p.layer].dirt.entries()) out.push([`texturas/grunge${p.layer}_${i}.jpg`, await bytes(d)]);
	}
	for (const [i, s] of shadows.entries()) {
		const grey = greyOf(s.canvas); drop(s.canvas);
		out.push([`texturas/sombra${i}.png`, await bytes(await blobOf(grey, 'image/png'))]); drop(grey);
	}
	if (marks || x.buttons) out.push(['texturas/tintas.jpg', await bytes(await chart())]);
	if (marks && x.stamp) out.push(['texturas/sello.jpg', await bytes(x.stamp.color)], ['texturas/sello.png', await bytes(x.stamp.alpha)]);
	return usdzOf(out);
}

