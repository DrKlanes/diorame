import { useEffect, useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { setGalleryOpen } from '../../../hooks/useGalleryOpen';
import { thumbFromBlob, type ThumbResult } from '../../../utils/galleryThumbs';
import { Ico } from '../../../design-system/Ico';
import { opensFromFiles } from '../gallery/recentPick';
import { displayName, relativeDate, type GalleryItem } from '../gallery/galleryItems';
import { useWelcomeRecents } from './useWelcomeRecents';

// «Recientes» row of the welcome. What it shows and does: useWelcomeRecents.ts.

const GAP = 8;

export function WelcomeRecents({ open, dark }: { open: boolean; dark: boolean }) {
	const { t } = useTranslation();
	const { shown, fit, setGridEl, inputs, openItem } = useWelcomeRecents(open, GAP);

	if (shown.length === 0) return null;

	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const filesHint = shown.some(opensFromFiles);
	return (
		<div style={{ padding: '14px 24px 18px', borderTop: `1px solid ${dk(dark, T.border, T.borderDark)}` }}>
			<input {...inputs.file} />
			<input {...inputs.picker} />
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
