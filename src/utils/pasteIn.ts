import { toast } from 'sonner';
import { askForSvg, type Pasted } from './clipboardRead';
import { importPictures } from './importPictures';
import { copiedHere, type Copied } from './layerClipboard';
import { bringOwn, inTurn, PASTE_TOAST } from './pasteOwn';
import type { Importing } from './importSpot';

async function bring(on: Importing, given: Pasted, copying: Promise<Copied | null> | null): Promise<void> {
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
	const own = found.kind === 'svg' ? await copiedHere({ svg: found.text }) : found.loose ? await copiedHere({ picture: found.files[0] }) : null;
	if (own) { await bringOwn(on, own); return; }
	// «Todas las capas» would drag the whole drawing with what has just been pasted.
	if (getState().moveAllLayers) dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: false });
	if (found.kind === 'svg') await importPictures(on, [new File([found.text], 'clipboard.svg', { type: 'image/svg+xml' })], { oneLayer: true });
	else await importPictures(on, found.files, { oneLayer: true, note: found.loose ? t('toast.paste.wasVectorDesc') : undefined });
}

/**
 * What a paste brought into the drawing, through the importers a dropped file goes through (their caps, their notices, one
 * undo step, the Move tool). An SVG comes in whole on one layer, so that it moves on its own. Two in a row come in one after
 * the other. `copying`: the copy that had not finished when it was pasted.
 */
export function pasteIn(on: Importing, given: Pasted, copying: Promise<Copied | null> | null): Promise<void> {
	return inTurn(() => bring(on, given, copying));
}
