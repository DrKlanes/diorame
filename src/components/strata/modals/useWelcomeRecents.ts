import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useStrata } from '../StrataContext';
import { useSaveLoad } from '../../../hooks/useSaveLoad';
import { diorAccept } from '../../../utils/appleTouch';
import { listRecents, subscribeRecents, renderPendingRecentThumbs, type RecentEntry } from '../../../utils/galleryRecents';
import { useGalleryActions } from '../gallery/useGalleryActions';
import { useRecentPicker } from '../gallery/useRecentPicker';
import { fromRecent } from '../gallery/galleryItems';

// The last files of the welcome, from the same store and the same thumbnail cache as the gallery's Recientes tab. Opening goes
// through the gallery's own action (useGalleryActions.openItem) and the single loader (useSaveLoad.handleLoadProject): same
// validation, same «unsaved changes» question, same toasts.

const WELCOME_RECENTS = 6;
/** Narrowest a card may get: with less room fewer are shown (4, 3…), never shrunk. */
const MIN_CARD = 110;
const NOOP = () => {};

export function useWelcomeRecents(open: boolean, gap: number) {
	const { state, dispatch } = useStrata();
	const { handleLoadProject, triggerFileSelect, fileInputRef } = useSaveLoad();
	const [recents, setRecents] = useState<RecentEntry[]>([]);
	const [gridEl, setGridEl] = useState<HTMLDivElement | null>(null);
	const [room, setRoom] = useState(0);

	useEffect(() => {
		if (!gridEl) return;
		const measure = () => setRoom(gridEl.clientWidth);
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(measure);
		ro.observe(gridEl);
		return () => ro.disconnect();
	}, [gridEl]);

	useEffect(() => {
		if (!open) return;
		renderPendingRecentThumbs();
		let live = true;
		const pull = () => { listRecents().then(r => { if (live) setRecents(r.slice(0, WELCOME_RECENTS)); }); };
		pull();
		const off = subscribeRecents(pull);
		return () => { live = false; off(); };
	}, [open]);

	// A load that lands closes the welcome (toggled, so the pending autosave is not deleted), as a drop or the gallery do.
	const welcomeRef = useRef(state.isWelcomeModalOpen);
	welcomeRef.current = state.isWelcomeModalOpen;
	const closeWelcome = useCallback(() => { if (welcomeRef.current) dispatch({ type: 'TOGGLE_WELCOME_MODAL' }); }, [dispatch]);

	const load = useCallback((file: File, handle?: Parameters<typeof handleLoadProject>[1]) => handleLoadProject(file, handle ?? null, closeWelcome), [handleLoadProject, closeWelcome]);
	const pickFile = useCallback(() => triggerFileSelect(NOOP, closeWelcome), [triggerFileSelect, closeWelcome]);
	const { pickRecent, inputProps } = useRecentPicker({ load, onPicked: NOOP, pickSingle: pickFile });
	const { openItem } = useGalleryActions({ close: NOOP, load, pickAgain: pickRecent, refreshFolder: NOOP });

	const fit = room ? Math.max(1, Math.min(WELCOME_RECENTS, Math.floor((room + gap) / (MIN_CARD + gap)))) : WELCOME_RECENTS;
	const file = {
		ref: fileInputRef, type: 'file', accept: diorAccept(), style: { display: 'none' },
		onChange: (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) load(f); },
	};
	return { shown: recents.slice(0, fit).map(fromRecent), fit, room, setGridEl, inputs: { file, picker: inputProps }, openItem };
}
