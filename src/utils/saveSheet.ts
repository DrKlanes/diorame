// Saving where the browser cannot write over a file and the device is a tablet (iPad): through the system's sheet, which lets
// one choose the folder and says whether it was given up. A download says nothing: Safari asks first, and a «no» never reaches
// the page. The sheet only opens on a recent press, and only one at a time.
import { toast } from 'sonner';
import { isTablet } from './isTablet';
import { canOverwriteFiles, isAbortError } from './projectFile';

/** A save here cannot be taken for done just because it was asked for. */
export const isUnsureOfDownloads = (): boolean => isTablet() && !canOverwriteFiles();

export const hasSaveSheet = (): boolean => isUnsureOfDownloads() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

export function canHandOver(file: File): boolean {
	try { return hasSaveSheet() && navigator.canShare({ files: [file] }); } catch { return false; }
}

/** `late`: the press that asked for it is too old by now. `refused`: the sheet does not want this file. */
export type HandedOver = 'done' | 'canceled' | 'late' | 'refused';

export async function handOver(file: File): Promise<HandedOver> {
	try {
		await navigator.share({ files: [file] });
		return 'done';
	} catch (err) {
		if (isAbortError(err)) return 'canceled';
		const name = err instanceof DOMException ? err.name : '';
		if (name === 'NotAllowedError') return 'late';
		if (name === 'InvalidStateError') throw err; // another sheet is open
		console.warn('[save] the sheet refused the file:', err);
		return 'refused';
	}
}

let busy = false;
let offer: { id: string | number; onGivenUp: () => void } | null = null;

/** From here until `leaveSheet`, no other save starts: false if one is already on its way. A file left waiting for its press gives way to it. */
export function takeSheet(): boolean {
	if (busy) return false;
	busy = true;
	const before = offer;
	offer = null;
	if (before) toast.dismiss(before.id);
	return true;
}
export function leaveSheet(): void { busy = false; }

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
