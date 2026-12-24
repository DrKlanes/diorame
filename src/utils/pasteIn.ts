import { toast } from 'sonner';
import { getLayerBoundingBox } from '../components/strata/canvas/transformUtils';
import { MAX_IMAGES } from '../constants/imageImport';
import { askForSvg, type Pasted } from './clipboardRead';
import { decodeImages } from './imageAssets';
import { importPictures } from './importPictures';
import { importSpot, roomFor, strokeFinished, type Importing } from './importSpot';
import { copiedLayer, type CopiedLayer } from './layerClipboard';

/** One notice, however many times it is pasted. */
const PASTE_TOAST = 'layer-pasted';

/** A layer copied in Diorame comes back as it was drawn, at its size. */
async function bringOwn({ dispatch, getState, t }: Importing, { shapes, images, brush, renderMode, gradParams }: CopiedLayer): Promise<void> {
	const full = (title: string, description: string) => { toast.error(title, { id: PASTE_TOAST, description }); };
	// Before its box is measured: a picture that is not decoded has none.
	await decodeImages(images);
	await strokeFinished(getState);
	const s = getState(), room = roomFor(s);
	if (s.isExporting) return;
	if (room.layers <= 0) { full(t('toast.image.layersFullTitle'), t('toast.paste.layersFullDesc')); return; }
	const inUse = new Set(s.shapes.map(x => x.image?.id));
	if (Object.keys(images).filter(id => !inUse.has(id)).length > room.images) { full(t('toast.image.tooManyTitle'), t('toast.image.tooManyDesc', { count: MAX_IMAGES })); return; }
	const box = getLayerBoundingBox(shapes), { cx, cy } = importSpot(s);
	dispatch({ type: 'PASTE_LAYER', payload: { shapes, images, brush, renderMode, gradParams, dx: box ? cx - box.cx : 0, dy: box ? cy - box.cy : 0 } });
	if (s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
}

async function bring(on: Importing, given: Pasted, copying: Promise<CopiedLayer | null> | null): Promise<void> {
	const { dispatch, getState, t } = on;
	const justCopied = await copying;
	if (justCopied) { await bringOwn(on, justCopied); return; }
	let found = given;
	if (found.kind === 'svgToAsk') {
		const { files } = found, text = await askForSvg();
		found = text ? { kind: 'svg', text } : files.length ? { kind: 'files', files, loose: true } : { kind: 'nothing' };
	}
	if (found.kind !== 'svg' && found.kind !== 'files') {
		toast(t(`toast.paste.${found.kind}Title`), { id: PASTE_TOAST, description: t(`toast.paste.${found.kind}Desc`), duration: 10000 });
		return;
	}
	const own = found.kind === 'svg' ? await copiedLayer({ svg: found.text }) : found.loose ? await copiedLayer({ picture: found.files[0] }) : null;
	if (own) { await bringOwn(on, own); return; }
	// «Todas las capas» would drag the whole drawing with what has just been pasted.
	if (getState().moveAllLayers) dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: false });
	if (found.kind === 'svg') await importPictures(on, [new File([found.text], 'clipboard.svg', { type: 'image/svg+xml' })], { oneLayer: true });
	else await importPictures(on, found.files, { oneLayer: true, note: found.loose ? t('toast.paste.wasVectorDesc') : undefined });
}

let last: Promise<void> = Promise.resolve();

/**
 * What a paste brought into the drawing, through the importers a dropped file goes through (their caps, their notices, one
 * undo step, the Move tool). An SVG comes in whole on one layer, so that it moves on its own. Two in a row come in one after
 * the other. `copying`: the copy of a layer that had not finished when it was pasted.
 */
export function pasteIn(on: Importing, given: Pasted, copying: Promise<CopiedLayer | null> | null): Promise<void> {
	const turn = last.then(() => bring(on, given, copying));
	last = turn.catch(() => {});
	return turn;
}
