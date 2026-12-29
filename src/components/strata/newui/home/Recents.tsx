// The last drawings, along the bottom of the welcome: sheets of 4:3, as many as fit. Only where the browser can open them again.
import { useEffect, useState } from 'react';
import { setGalleryOpen } from '../../../../hooks/useGalleryOpen';
import { useTranslation } from '../../../../i18n';
import { thumbFromBlob, type ThumbResult } from '../../../../utils/galleryThumbs';
import { displayName, relativeDate, type GalleryItem } from '../../gallery/galleryItems';
import { opensFromFiles } from '../../gallery/recentPick';
import { useWelcomeRecents } from '../../modals/useWelcomeRecents';
import { Framed } from './Framed';

const GAP = 14, RADIUS = 9;

export function Recents({ open }: { open: boolean }) {
	const { t } = useTranslation();
	const { shown, fit, room, setGridEl, inputs, openItem } = useWelcomeRecents(open, GAP);
	if (!shown.length) return null;
	const w = room ? Math.floor((room - GAP * (fit - 1)) / fit) : 0;
	return (
		<div className="nu-recents">
			<input {...inputs.file} /><input {...inputs.picker} />
			<div className="nu-recents-head">
				<b>{t('modal.welcome.recent.title')}</b>
				{shown.some(opensFromFiles) && <span className="nu-quiet">{t('gallery.recent.filesHint')}</span>}
				<button type="button" className="nu-link" onClick={() => setGalleryOpen(true)}>{t('modal.welcome.recent.viewAll')}</button>
			</div>
			<div ref={setGridEl} className="nu-recents-row" style={{ gap: GAP }}>
				{w > 0 && shown.map(item => <Recent key={item.key} item={item} w={w} onOpen={openItem} />)}
			</div>
		</div>
	);
}

function Recent({ item, w, onOpen }: { item: GalleryItem; w: number; onOpen: (item: GalleryItem) => void }) {
	const { t, language } = useTranslation();
	const [thumb, setThumb] = useState<ThumbResult | null>(null);
	const blob = item.recent?.thumb ?? null, name = displayName(item.name);
	useEffect(() => {
		let live = true;
		if (blob) void thumbFromBlob(item.thumbKey, blob).then(r => { if (live) setThumb(r); });
		return () => { live = false; };
	}, [item.thumbKey, blob]);
	return (
		<button type="button" className="nu-sheet-key" style={{ width: w }} onClick={() => onOpen(item)} aria-label={opensFromFiles(item) ? t('gallery.card.openFromFiles', { name }) : undefined}>
			<Framed w={w} h={Math.round(w * .75)} radius={RADIUS}>{thumb?.kind === 'ok' && <img src={thumb.url} alt="" draggable={false} />}</Framed>
			<b title={item.name}>{name}</b>
			<span>{relativeDate(item.date, language)}</span>
		</button>
	);
}
