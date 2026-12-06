import React, { useCallback, useEffect, useRef, useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { useSaveLoad } from '../../../hooks/useSaveLoad';
import { setGalleryOpen } from '../../../hooks/useGalleryOpen';
import { diorAccept } from '../../../utils/appleTouch';
import { listRecents, subscribeRecents, renderPendingRecentThumbs, type RecentEntry } from '../../../utils/galleryRecents';
import { thumbFromBlob, type ThumbResult } from '../../../utils/galleryThumbs';
import { Ico } from '../../../design-system/Ico';
import { useGalleryActions } from '../gallery/useGalleryActions';
import { useRecentPicker } from '../gallery/useRecentPicker';
import { opensFromFiles } from '../gallery/recentPick';
import { fromRecent, displayName, relativeDate, type GalleryItem } from '../gallery/galleryItems';

// «Recientes» row of the welcome (v3.27.2): the last WELCOME_RECENTS files, from the same store and the same thumbnail
// cache as the gallery's Recientes tab. Opening goes through the gallery's own action (useGalleryActions.openItem) and the
// single loader (useSaveLoad.handleLoadProject): same validation, same «unsaved changes» question, same toasts.

const WELCOME_RECENTS = 6;
/** Narrowest a card may get: with less room fewer are shown (4, 3…), never shrunk. */
const MIN_CARD = 110;
const GAP = 8;
const NOOP = () => {};

export function WelcomeRecents({ open, dark }: { open: boolean; dark: boolean }) {
	const { t } = useTranslation();
	const { state, dispatch } = useStrata();
	const { handleLoadProject, triggerFileSelect, fileInputRef } = useSaveLoad();
	const [recents, setRecents] = useState<RecentEntry[]>([]);
	const [gridEl, setGridEl] = useState<HTMLDivElement | null>(null);
	const [fit, setFit] = useState(WELCOME_RECENTS);

	useEffect(() => {
		if (!gridEl) return;
		const measure = () => setFit(Math.max(1, Math.min(WELCOME_RECENTS, Math.floor((gridEl.clientWidth + GAP) / (MIN_CARD + GAP)))));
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

	if (recents.length === 0) return null;

	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const shown = recents.slice(0, fit).map(fromRecent);
	const filesHint = shown.some(opensFromFiles);
	return (
		<div style={{ padding: '14px 24px 18px', borderTop: `1px solid ${dk(dark, T.border, T.borderDark)}` }}>
			<input ref={fileInputRef} type="file" accept={diorAccept()} style={{ display: 'none' }}
				onChange={e => { const f = e.target.files?.[0]; if (f) load(f); }} />
			<input {...inputProps} />
			<div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
				<span style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
					<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 12, color: dk(dark, T.dark, T.textDark) as string }}>
						{t('modal.welcome.recent.title')}
					</span>
					{filesHint && (
						<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 10, color: muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
							{t('gallery.recent.filesHint')}
						</span>
					)}
				</span>
				<button
					type="button"
					onClick={() => setGalleryOpen(true)}
					style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: T.purple, fontFamily: TYPE.numericValue.family, fontWeight: 500, fontSize: TYPE.numericValue.size }}
				>
					{t('modal.welcome.recent.viewAll')}
				</button>
			</div>
			<div ref={setGridEl} style={{ display: 'grid', gridTemplateColumns: `repeat(${fit}, minmax(0, 1fr))`, gap: GAP }}>
				{shown.map(item => <RecentCard key={item.key} item={item} dark={dark} muted={muted} onOpen={openItem} />)}
			</div>
		</div>
	);
}

const DOTS = `radial-gradient(circle, ${T.loader.inkBlue}26 0 30%, transparent 36%) 0 0 / 7px 7px`;

function RecentCard({ item, dark, muted, onOpen }: { item: GalleryItem; dark: boolean; muted: string; onOpen: (item: GalleryItem) => void }) {
	const { t, language } = useTranslation();
	const [thumb, setThumb] = useState<ThumbResult | null>(null);
	const [hovered, setHovered] = useState(false);
	const blob = item.recent?.thumb ?? null;

	useEffect(() => {
		let live = true;
		if (!blob) { setThumb({ kind: 'empty' }); return; }
		thumbFromBlob(item.thumbKey, blob).then(r => { if (live) setThumb(r); });
		return () => { live = false; };
	}, [item.thumbKey, blob]);

	const fromFiles = opensFromFiles(item);
	return (
		<button
			type="button"
			onClick={() => onOpen(item)}
			title={item.name}
			aria-label={fromFiles ? t('gallery.card.openFromFiles', { name: displayName(item.name) }) : undefined}
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			style={{
				display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, padding: 4, cursor: 'pointer', border: 'none', textAlign: 'left',
				borderRadius: RADIUS.fxRow + 2, background: hovered ? dk(dark, T.light, T.hoverDark) as string : 'transparent',
			}}
		>
			<div style={{
				position: 'relative', aspectRatio: '4 / 3', borderRadius: RADIUS.fxRow, overflow: 'hidden', background: T.loader.paper,
				boxShadow: dk(dark, `inset 0 0 0 1px ${T.border}`, 'none') as string,
			}}>
				{thumb === null && <div style={{ position: 'absolute', inset: 0, background: DOTS }} />}
				{thumb?.kind === 'ok' && <img src={thumb.url} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />}
			</div>
			<span style={{ fontFamily: TYPE.fileName.family, fontWeight: TYPE.fileName.weight, fontSize: 11, color: dk(dark, T.dark, T.textDark) as string, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
				{displayName(item.name)}
			</span>
			<span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 10, color: muted, marginTop: -2 }}>
				<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{relativeDate(item.date, language)}</span>
				{fromFiles && <Ico name="open" size={11} />}
			</span>
		</button>
	);
}
