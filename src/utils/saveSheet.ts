// Saving where the browser cannot write over a file and the device is a tablet (iPad): through the system's sheet, which lets
// one choose the folder and says whether it was given up. A download says nothing: Safari asks first, and a «no» never reaches
// the page. The sheet only opens on a recent press, and only one at a time.
import { toast } from 'sonner';
import type { AppState } from '../types/strataTypes';
import { isStillAsSaved, type SavedFields } from './diorPayload';
import { isTablet } from './isTablet';
import { canOverwriteFiles, isAbortError } from './projectFile';

/** A save here cannot be taken for done just because it was asked for. */
export const isUnsureOfDownloads = (): boolean => isTablet() && !canOverwriteFiles();

export const hasSaveSheet = (): boolean => isUnsureOfDownloads() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

export function canHandOver(file: File): boolean {
	try { return hasSaveSheet() && navigator.canShare({ files: [file] }); } catch { return false; }
}

/** `late`: the press that asked for it is too old by now. `refused`: the sheet does not want this file. `left`: it never answered, and another save
 *  took its place; whatever it says from then on is not heard. */
export type HandedOver = 'done' | 'canceled' | 'late' | 'refused' | 'left';

/** A sheet with no answer for this long does not hold back a new press on «Guardar»: Safari may never give it. */
const PATIENCE_MS = 2000;
let asked: { at: number; leave: () => void } | null = null;
/** Sheets left behind that still have not answered. */
let silent = 0;

export async function handOver(file: File): Promise<HandedOver> {
	const answer = askSheet(file);
	let mine: typeof asked = null;
	const left = new Promise<HandedOver>(resolve => {
		mine = asked = {
			at: performance.now(),
			leave: () => {
				silent++;
				const heard = () => { silent--; };
				answer.then(heard, heard);
				resolve('left');
			},
		};
	});
	try { return await Promise.race([answer, left]); } finally { if (asked === mine) asked = null; }
}

async function askSheet(file: File): Promise<HandedOver> {
	try {
		await navigator.share({ files: [file] });
		return 'done';
	} catch (err) {
		if (isAbortError(err)) return 'canceled';
		const name = err instanceof DOMException ? err.name : '';
		if (name === 'NotAllowedError') return 'late';
		// Another sheet is open. If it is one that was left behind, there is no other coming: the file is downloaded.
		if (name === 'InvalidStateError' && !silent) throw err;
		console.warn('[save] the sheet refused the file:', err);
		return 'refused';
	}
}

let taken: object | null = null;
let offer: { id: string | number; onGivenUp: () => void } | null = null;

/** From here until what it returns is called, no other save starts: null if one is already on its way, unless its sheet does not answer. A file left
 *  waiting for its press gives way to it. */
export function takeSheet(): (() => void) | null {
	if (taken) {
		if (!asked || performance.now() - asked.at < PATIENCE_MS) return null;
		asked.leave();
		asked = null;
	}
	const mine = taken = {};
	const before = offer;
	offer = null;
	if (before) toast.dismiss(before.id);
	return () => { if (taken === mine) taken = null; };
}

/** Off to something else, as the gallery, that the notice would stay on top of: the file is given up, and the drawing goes on unsaved. */
export function withdrawSheet(): void {
	const before = offer;
	if (!before) return;
	offer = null;
	toast.dismiss(before.id);
	before.onGivenUp();
}

/** The file is ready and only a press is missing: a notice that stays, with the button that gives it. `onGivenUp`: closed without pressing it. */
export function offerSheet(words: { title: string; filename: string; button: string }, onPress: () => void, onGivenUp: () => void): void {
	const mine = { id: '' as string | number, onGivenUp };
	offer = mine;
	mine.id = toast.info(words.title, {
		description: words.filename,
		duration: Infinity,
		action: { label: words.button, onClick: () => { if (offer === mine) onPress(); } },
		onDismiss: () => { if (offer === mine) { offer = null; onGivenUp(); } },
	});
}

let started: { projectId: string; fields: SavedFields } | null = null;

/** What the last download that was only started took away; null once a save is sure. */
export function noteStarted(projectId: string | null, fields: SavedFields): void { started = projectId ? { projectId, fields } : null; }

/** Whether this drawing is, as it is now, in a download that was only started. It may have been given up, and the page is not told: the safety copy
 *  is kept as that of a downloaded one, and the next drawing goes to its own. */
export function isInStartedDownload(state: AppState): boolean {
	if (started && started.projectId !== state.projectMeta.projectId) started = null;
	return !!started && isStillAsSaved(started.fields, state);
}
