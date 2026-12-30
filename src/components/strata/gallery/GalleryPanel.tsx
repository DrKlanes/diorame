import React from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { DiModal } from '../modals';
import { useTranslation } from '../../../i18n';
import { GalleryToolbar } from './GalleryToolbar';
import { GalleryCard } from './GalleryCard';
import { GalleryEmpty, FolderChoose, FolderReopen, GalleryLoading, FolderBar, LinkButton } from './GalleryStates';
import { useGallery } from './useGallery';
import { opensFromFiles } from './recentPick';
import { KofiPill } from '../KofiPill';

// «Abrir»: a gallery of .dior over the canvas, the drawing visible behind. Opened by the Open button and
// Ctrl/Cmd+O; a drop or an OS launch still open the file straight away. What it does: useGallery.tsx.

const COARSE = typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches;

export function GalleryPanel({ dark }: { dark: boolean }) {
	const { t } = useTranslation();
	const {
		open, close, tab, changeTab, withRecent, secondTab, withOpened, query, setQuery, sort, setSort, recents, items, shown,
		folder, choose, reopen, pickFile, pickOpened, scrollRoot, setScrollRoot, card, inputs,
		selected, selecting, selectMode, canSelect, startSelection, endSelection, bulk, canBulk,
	} = useGallery();

	const grid = (
		<div style={{
			display: 'grid', gap: 6, padding: '4px 14px 88px',
			gridTemplateColumns: `repeat(auto-fill, minmax(${COARSE && typeof matchMedia === 'function' && matchMedia('(orientation: portrait)').matches ? 180 : 200}px, 1fr))`,
		}}>
			{shown.map(item => <GalleryCard key={item.key} item={item} dark={dark} scrollRoot={scrollRoot} {...card(item)} />)}
		</div>
	);
	const noMatch = items.length > 0 && shown.length === 0
		? <GalleryEmpty dark={dark} title={t('gallery.noMatch', { q: query.trim() })} />
		: null;

	let body: React.ReactNode;
	if (tab === 'recent') {
		body = recents === null ? null
			: recents.length === 0 ? <GalleryEmpty dark={dark} title={t('gallery.recent.emptyTitle')} hint={t('gallery.recent.emptyHint')} />
			: (
				<>
					{items.some(opensFromFiles) && (
						<div style={{ padding: '0 20px 8px', fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 12, color: dk(dark, T.muted, T.textDarkMuted) }}>
							{t('gallery.recent.filesHint')}
						</div>
					)}
					{noMatch ?? grid}
				</>
			);
	} else if (tab === 'folder') {
		body = folder.status === 'idle' ? <FolderChoose dark={dark} onChoose={choose} />
			: folder.status === 'prompt' ? <FolderReopen dark={dark} name={folder.name} onReopen={reopen} onChoose={choose} />
			: folder.status === 'loading' ? <GalleryLoading dark={dark} />
			: (
				<>
					<FolderBar dark={dark} name={folder.name} readOnly={folder.readOnly} count={folder.entries.length} onChange={choose} />
					{folder.entries.length === 0 ? <GalleryEmpty dark={dark} title={t('gallery.folder.noFiles')} /> : noMatch ?? grid}
				</>
			);
	} else {
		body = items.length === 0
			? <GalleryEmpty dark={dark} title={t('gallery.opened.emptyTitle')} hint={t('gallery.opened.emptyHint')} action={<DiModal.PrimaryAction onClick={pickOpened}>{t('gallery.opened.pick')}</DiModal.PrimaryAction>} />
			: (
				<>
					<div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 20px 8px' }}>
						<LinkButton dark={dark} onClick={pickOpened}>{t('gallery.opened.pick')}</LinkButton>
					</div>
					{noMatch ?? grid}
				</>
			);
	}

	const muted = dk(dark, T.muted, T.textDarkMuted);
	return (
		<DiModal open={open} onClose={close} dark={dark} width="min(1120px, 92vw)">
			<div style={{ position: 'relative', height: 'min(820px, 88vh)', display: 'flex', flexDirection: 'column' }}>
				{inputs}

				<div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '20px 20px 0' }}>
					<span style={{ flex: 1, fontFamily: TYPE.panelHeader.family, fontWeight: 700, fontSize: 15, color: dk(dark, T.dark, T.textDark) }}>
						{t('gallery.title')}
					</span>
					{COARSE && canSelect && !selectMode && (
						<LinkButton dark={dark} onClick={startSelection}>{t('gallery.select')}</LinkButton>
					)}
					<DiModal.CloseButton />
				</div>
				<GalleryToolbar dark={dark} tab={tab} withRecent={withRecent} secondTab={secondTab} withOpened={withOpened} onTab={changeTab} query={query} onQuery={setQuery} sort={sort} onSort={setSort} onPickFile={pickFile} />
				<div ref={setScrollRoot} style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
					{body}
				</div>

				{/* Ko-fi: bottom-right, out of the way of the selection bar, which replaces it */}
				{!selecting && (
					<div style={{ position: 'absolute', right: 20, bottom: 20 }}>
						<KofiPill dark={dark} label={t('gallery.kofi')} floating />
					</div>
				)}
				{selecting && (
					<div role="toolbar" style={{
						position: 'absolute', left: '50%', bottom: 20, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 4,
						height: 44, padding: '0 6px 0 18px', borderRadius: RADIUS.pill, whiteSpace: 'nowrap',
						background: dk(dark, T.white, T.panelDarkOpaque), boxShadow: dk(dark, '0 8px 28px rgba(0,0,0,0.18)', '0 8px 28px rgba(0,0,0,0.6)'),
						border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
					}}>
						<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 13, color: selected.size ? dk(dark, T.dark, T.textDark) : muted, marginRight: 8 }}>
							{t(selected.size === 1 ? 'gallery.selection.countOne' : 'gallery.selection.count', { n: selected.size })}
						</span>
						<DiModal.PrimaryAction onClick={bulk} disabled={!canBulk}>
							{t(tab === 'recent' ? 'gallery.menu.removeRecent' : 'gallery.menu.discard')}
						</DiModal.PrimaryAction>
						<DiModal.SecondaryAction onClick={endSelection}>{t('gallery.selection.cancel')}</DiModal.SecondaryAction>
					</div>
				)}
			</div>
		</DiModal>
	);
}
