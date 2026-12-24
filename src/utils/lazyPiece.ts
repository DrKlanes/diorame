import { toast } from 'sonner';
import { ChunkError, loadChunk } from './loadChunk';
import { reloadOrStay } from './reloadFresh';
import type { TranslationParams } from '../i18n';

// Pieces of the editor that are not needed to start drawing, each in a file of its own. They are all loaded in the background
// as soon as the app is up (hooks/usePieceWarmUp.ts) and stay in memory: opening a panel waits for nothing, and a tab left
// open across a deploy does not ask for files that are gone. Asked for before that, they are loaded there and then.

export type Piece<T> = {
	/** The piece, or null while it is not here. */
	now: () => T | null;
	/** Loads it (once). Rejects with a ChunkError; the next call tries again. */
	ask: () => Promise<T>;
	subscribe: (onArrival: () => void) => () => void;
};

type TFunction = (key: string, params?: TranslationParams) => string;

/** Every piece, in the order the background loads them. */
export const pieces: Piece<unknown>[] = [];

export function lazyPiece<T>(load: () => Promise<T>): Piece<T> {
	let value: T | null = null;
	let asking: Promise<T> | null = null;
	const waiting = new Set<() => void>();
	const piece: Piece<T> = {
		now: () => value,
		ask: () => (asking ??= loadChunk(load).then(
			v => { value = v; waiting.forEach(f => f()); return v; },
			e => { asking = null; throw e; },
		)),
		subscribe: onArrival => { waiting.add(onArrival); return () => { waiting.delete(onArrival); }; },
	};
	pieces.push(piece);
	return piece;
}

const TOAST = 'piece-failed';
/** Pressing «Reintentar» with no network fails at once: long enough to see that it tried. */
const RETRY_MS = 600;

/** Runs `use` with the piece loaded: in this same turn if it is here (the usual case), or once it arrives. If it does not
 *  arrive, a notice: try again, or reload when the file is gone. The drawing is not touched either way. */
export function withPiece(piece: Piece<unknown>, t: TFunction, use: () => void): void {
	if (piece.now()) { use(); return; }
	piece.ask().then(() => { toast.dismiss(TOAST); use(); }, e => pieceFailed(e, t, () => withPiece(piece, t, use)));
}

function pieceFailed(error: unknown, t: TFunction, retry: () => void): void {
	const gone = error instanceof ChunkError && error.gone;
	// preventDefault: the same toast says what is going on, instead of closing.
	const again = { label: t('toast.piece.retry'), onClick: (e: { preventDefault: () => void }) => {
		e.preventDefault();
		toast.loading(t('toast.piece.loading'), { id: TOAST, description: undefined, duration: Infinity, action: undefined });
		setTimeout(retry, RETRY_MS);
	} };
	const reload = { label: t('pwa.update.reload'), onClick: (e: { preventDefault: () => void }) => {
		e.preventDefault();
		toast.loading(t('pwa.update.reloading'), { id: TOAST, description: undefined, duration: Infinity, action: undefined });
		// Still here: unsaved changes, and the browser's question was answered no.
		void reloadOrStay().then(() => toast.dismiss(TOAST));
	} };
	toast.error(t('toast.piece.title'), { id: TOAST, description: t(gone ? 'toast.piece.goneDesc' : 'toast.piece.offlineDesc'), duration: 20000, action: gone ? reload : again });
}
