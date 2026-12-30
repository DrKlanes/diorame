// «Abrir» in the new interface: one bar, the sheets, and nothing else. What it does is gallery/useGallery.ts's, as in today's panel.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KOFI_URL } from '../../../../constants/kofi';
import { useTranslation } from '../../../../i18n';
import { GalleryLoading } from '../../gallery/GalleryStates';
import type { GallerySort, GalleryTab } from '../../gallery/galleryItems';
import { opensFromFiles } from '../../gallery/recentPick';
import { useGallery, type GalleryState } from '../../gallery/useGallery';
import { DiModal } from '../../modals/DiModal';
import { Icon } from '../glyphs';
import { Owl } from '../Owl';
import { Sheet } from './Sheet';
import { useAside } from './useAside';

const GAP = 16, NARROWEST = 200;
const COARSE = typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches;
const TAB: Record<GalleryTab, string> = { recent: 'gallery.tab.recent', folder: 'gallery.tab.folder', opened: 'gallery.tab.opened' };

export function Gallery({ dark }: { dark: boolean }) {
	const g = useGallery();
	useAside(g.open);
	return (
		<DiModal open={g.open} onClose={g.close} dark={dark} width="min(1040px, calc(100vw - 24px))">
			<Inside g={g} dark={dark} />
		</DiModal>
	);
}

function Inside({ g, dark }: { g: GalleryState; dark: boolean }) {
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => { root.current?.focus(); }, []);
	return (
		<div ref={root} tabIndex={-1} className="nu-gallery">
			{g.inputs}
			<Bar g={g} />
			<div ref={g.setScrollRoot} className="nu-gallery-body"><Body g={g} dark={dark} /></div>
			<div className="nu-gallery-foot">
				{g.selecting ? (
					<div role="toolbar" className="nu-chosen">
						<b>{t(g.selected.size === 1 ? 'gallery.selection.countOne' : 'gallery.selection.count', { n: g.selected.size })}</b>
						<button type="button" className="nu-act nu-first" onClick={g.bulk} disabled={!g.canBulk}>{t(g.tab === 'recent' ? 'gallery.menu.removeRecent' : 'gallery.menu.discard')}</button>
						<button type="button" className="nu-act" onClick={g.endSelection}>{t('gallery.selection.cancel')}</button>
					</div>
				) : (
					<>
						{COARSE && g.canSelect && g.shown.length > 0 && <button type="button" className="nu-link" onClick={g.startSelection}>{t('gallery.select')}</button>}
						<a className="nu-link nu-quiet" href={KOFI_URL} target="_blank" rel="noopener noreferrer"><Icon name="cup" size={18} />{t('gallery.kofi')}</a>
					</>
				)}
			</div>
		</div>
	);
}

function Bar({ g }: { g: GalleryState }) {
	const { t } = useTranslation();
	return (
		<div className="nu-gallery-bar">
			<b>{t('gallery.title')}</b>
			{g.tabs.length > 1 && <div role="tablist">{g.tabs.map(tab => <button key={tab} type="button" role="tab" className="nu-choice" aria-selected={g.tab === tab} onClick={() => g.changeTab(tab)}>{t(TAB[tab])}</button>)}</div>}
			<label className="nu-search">
				<Icon name="search" size={20} />
				<input type="search" value={g.query} onChange={e => g.setQuery(e.target.value)} placeholder={t('home.search')} aria-label={t('gallery.search')} />
			</label>
			<span />
			<select className="nu-act" value={g.sort} onChange={e => g.setSort(e.target.value as GallerySort)} aria-label={t('gallery.sort.label')}>
				<option value="new">{t('gallery.sort.new')}</option>
				<option value="old">{t('gallery.sort.old')}</option>
				<option value="name">{t('gallery.sort.name')}</option>
			</select>
			<button type="button" className="nu-act" onClick={g.pickFile}>{t('gallery.pickFile')}</button>
			<DiModal.CloseButton />
		</div>
	);
}

function Body({ g, dark }: { g: GalleryState; dark: boolean }) {
	const { t } = useTranslation();
	const { folder } = g;
	const sheets = g.items.length && !g.shown.length ? <Empty title={t('gallery.noMatch', { q: g.query.trim() })} /> : <Sheets g={g} />;
	if (g.tab === 'recent') {
		if (!g.recents) return null;
		if (!g.recents.length) return <Empty owl title={t('gallery.nobody')} />;
		return <>{g.items.some(opensFromFiles) && <p className="nu-gallery-note">{t('gallery.recent.filesHint')}</p>}{sheets}</>;
	}
	if (g.tab === 'opened') {
		if (!g.items.length) return <Empty owl title={t('gallery.nobody')} act={{ name: t('gallery.opened.pick'), go: g.pickOpened }} />;
		return <><p className="nu-gallery-note"><button type="button" className="nu-link" onClick={g.pickOpened}>{t('gallery.opened.pick')}</button></p>{sheets}</>;
	}
	if (folder.status === 'idle') return <Empty title={t('gallery.folder.emptyTitle')} hint={t('gallery.folder.emptyHint')} act={{ name: t('gallery.folder.choose'), go: g.choose }} />;
	if (folder.status === 'loading') return <GalleryLoading dark={dark} />;
	if (folder.status === 'prompt') {
		return <Empty title={t('gallery.folder.reopen', { name: folder.name })} hint={t('gallery.folder.reopenHint')} act={{ name: t('gallery.title'), go: g.reopen }} other={{ name: t('gallery.folder.chooseOther'), go: g.choose }} />;
	}
	return (
		<>
			<p className="nu-gallery-note">
				<b>{folder.name}</b> {t(folder.entries.length === 1 ? 'gallery.folder.countOne' : 'gallery.folder.count', { n: folder.entries.length })}{folder.readOnly && ` · ${t('gallery.folder.readOnly')}`}
				<button type="button" className="nu-link" onClick={g.choose}>{t('gallery.folder.change')}</button>
			</p>
			{folder.entries.length ? sheets : <Empty title={t('gallery.folder.noFiles')} />}
		</>
	);
}

type Way = { name: string; go: () => void };

/** The owl, only where the gallery itself is empty: not with a search that finds nothing, nor where the browser asks for a folder. */
function Empty({ owl, title, hint, act, other }: { owl?: boolean; title: string; hint?: string; act?: Way; other?: Way }): ReactNode {
	return (
		<div className="nu-empty">
			{owl && <Owl size={72} />}
			<b>{title}</b>
			{hint && <p>{hint}</p>}
			{act && <div><button type="button" className="nu-act nu-first" onClick={act.go}>{act.name}</button>{other && <button type="button" className="nu-act" onClick={other.go}>{other.name}</button>}</div>}
		</div>
	);
}

function Sheets({ g }: { g: GalleryState }) {
	const [room, setRoom] = useState(0);
	const [el, setEl] = useState<HTMLDivElement | null>(null);
	useEffect(() => {
		if (!el) return;
		const sizes = new ResizeObserver(() => setRoom(el.clientWidth));
		sizes.observe(el);
		return () => sizes.disconnect();
	}, [el]);
	const columns = Math.max(1, Math.floor((room + GAP) / (NARROWEST + GAP))), w = Math.floor((room - GAP * (columns - 1)) / columns);
	return (
		<div ref={setEl} className="nu-gallery-sheets" style={{ gap: GAP }}>
			{room > 0 && g.shown.map(item => <Sheet key={item.key} item={item} w={w} scrollRoot={g.scrollRoot} {...g.card(item)} />)}
		</div>
	);
}
