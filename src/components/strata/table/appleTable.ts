// The table on iPhone and iPad: a USDZ made here, in the browser, that Apple's AR Quick Look opens over the camera
// (WebXR does not exist there). What is made is kept until another drawing or another choice of effects takes its place.
import { SPREADS, type TablePick } from '../../../utils/tablePick';
import type { DiorProject } from '../canvas/diorRender';
import { bakeTable, drop, release, type TableScene } from './bakeTable';
import { fxOf, moteCount, motesOf } from './tableFx';
import { layoutOf } from './tableLayout';
import { leanOf, outlinesOf, shadowOf } from './tableShadow';
import { livingInkOf } from './tableInk';
import { filesOf, pairOf, type LayerFiles } from './tableTextures';
import { grungeWeather, stampPicture } from './tableWeather';
import { buildUsdz } from './usdz';
import { spreadBy } from './usdzSpread';
import { TABLE_DEPTH, TABLE_SIDE, TABLE_TURN } from './tableDefaults';

/** What takes long to make, kept for the drawing: another choice of effects only writes the file again. */
type Parts = { project: DiorProject; grunge: boolean; ink: boolean; scene: TableScene; files: LayerFiles[] };
let parts: Parts | null = null;
async function partsOf(project: DiorProject, wantsGrunge: boolean, ink: boolean, isCurrent: () => boolean): Promise<Parts> {
	if (parts?.project === project && parts.ink === ink && (parts.grunge || !wantsGrunge)) return parts;
	const scene = await bakeTable(project, isCurrent, undefined, ink ? livingInkOf(project) : null), grunge = wantsGrunge ? await grungeWeather(fxOf(project).grunge) : null;
	try {
		const files: LayerFiles[] = [];
		for (const l of scene.layers) {
			if (!isCurrent()) throw new Error('superseded');
			files.push(await filesOf(l, scene.box, grunge));
		}
		return parts = { project, grunge: wantsGrunge, ink, scene: outlinesOf(scene), files };
	} finally {
		release(scene.layers);
		if (grunge) drop(grunge.picture);
	}
}

async function tableUsdz(project: DiorProject, pick: TablePick, ink: boolean, isCurrent: () => boolean): Promise<Blob> {
	const { scene, files } = await partsOf(project, pick.grunge, ink, isCurrent), { motes } = fxOf(project);
	// The spacing control goes with the marks (Moisés): without them, the drawing alone, as far apart as was chosen.
	const buttons = pick.marks && scene.layers.length > 1;
	const stamp = pick.marks ? await stampPicture() : null, l = layoutOf(scene, TABLE_SIDE, buttons ? TABLE_DEPTH : TABLE_DEPTH * SPREADS[pick.spread]);
	return buildUsdz(pick.grunge ? files : files.map(f => ({ ...f, dirt: [] })), l, {
		wiggle: pick.wiggle, layerIndex: i => scene.layers[i].index,
		motes: pick.particles ? motesOf(l, motes, moteCount(motes)) : [],
		buttons, opensAt: pick.spread,
		marks: pick.marks, stamp: stamp ? await pairOf(stamp) : null,
		shadow: pick.shadow ? k => shadowOf(scene, spreadBy(l, k), 512, leanOf(TABLE_TURN)) : null,
	});
}

let kept: { project: DiorProject; choice: string; url: string } | null = null;

/** Resolves with what opens the camera. Quick Look only opens from a recent tap: the caller sees to that.
 *  `ink`: «Tinta viva» goes to the table too, if the drawing has it on (utils/tableInk.ts). */
export async function prepareAppleTable(project: DiorProject, pick: TablePick, isCurrent: () => boolean, ink = false): Promise<() => void> {
	const choice = JSON.stringify([pick, ink]);
	if (!kept || kept.project !== project || kept.choice !== choice) {
		const file = await tableUsdz(project, pick, ink, isCurrent);
		if (!isCurrent()) throw new Error('superseded');
		if (kept) URL.revokeObjectURL(kept.url);
		kept = { project, choice, url: URL.createObjectURL(file) };
	}
	const { url } = kept;
	return () => {
		const a = document.createElement('a');
		a.rel = 'ar'; a.href = url; a.download = 'diorama.usdz';
		a.append(document.createElement('img'));      // without a picture inside, Safari opens the file instead of the camera
		a.style.display = 'none';
		document.body.append(a);
		a.click();
		window.setTimeout(() => a.remove(), 1000);
	};
}
