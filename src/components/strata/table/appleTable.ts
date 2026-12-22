// The table on iPhone and iPad: a USDZ made here, in the browser, that Apple's AR Quick Look opens over the camera
// (WebXR does not exist there). What is made is kept until another drawing or another choice of effects takes its place.
import type { DiorProject } from '../canvas/diorRender';
import { bakeTable, drop, release } from './bakeTable';
import { fxOf, moteCount, motesOf, type TablePick } from './tableFx';
import { layoutOf } from './tableLayout';
import { leanOf, shadowOf } from './tableShadow';
import { filesOf, pairOf, type LayerFiles } from './tableTextures';
import { grungeWeather, stampPicture } from './tableWeather';
import { buildUsdz } from './usdz';
import { spreadBy } from './usdzSpread';
import { TABLE_DEPTH, TABLE_SIDE, TABLE_TURN } from './tableDefaults';

export async function tableUsdz(project: DiorProject, pick: TablePick, isCurrent: () => boolean): Promise<Blob> {
	const scene = await bakeTable(project, isCurrent), fx = fxOf(project);
	const [grunge, stamp] = await Promise.all([pick.grunge ? grungeWeather(fx.grunge) : null, stampPicture()]);
	try {
		const files: LayerFiles[] = [], many = scene.layers.length > 1;
		for (const l of scene.layers) {
			if (!isCurrent()) throw new Error('superseded');
			files.push(await filesOf(l, scene.box, grunge));
		}
		const l = layoutOf(scene, TABLE_SIDE, TABLE_DEPTH);
		return await buildUsdz(files, l, {
			wiggle: pick.wiggle, layerIndex: i => scene.layers[i].index,
			motes: pick.particles ? motesOf(l, fx.motes, moteCount(fx.motes)) : [],
			buttons: many && l.depth > 0,
			marks: true, stamp: stamp ? await pairOf(stamp) : null,
			shadow: pick.shadow ? k => shadowOf(scene, spreadBy(l, k), 512, leanOf(TABLE_TURN)) : null,
		});
	} finally {
		release(scene.layers);
		if (grunge) drop(grunge.picture);
	}
}

let kept: { project: DiorProject; choice: string; url: string } | null = null;

/** Resolves with what opens the camera. Quick Look only opens from a recent tap: the caller sees to that. */
export async function prepareAppleTable(project: DiorProject, pick: TablePick, isCurrent: () => boolean): Promise<() => void> {
	const choice = JSON.stringify(pick);
	if (!kept || kept.project !== project || kept.choice !== choice) {
		const file = await tableUsdz(project, pick, isCurrent);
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
