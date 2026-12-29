// One drawing of the gallery: its sheet, with the ring if it is the open one, its name with what can be done with it, and when it is
// from. Pressing it opens it, or chooses it while several are being chosen. Its picture is asked for as it comes near.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from '../../../../i18n';
import type { ThumbResult } from '../../../../utils/galleryThumbs';
import { displayName, fileSize, relativeDate, type GalleryItem } from '../../gallery/galleryItems';
import { opensFromFiles } from '../../gallery/recentPick';
import { useThumb } from '../../gallery/useThumb';
import type { CardMenuOption } from '../../gallery/useGallery';
import { Icon } from '../glyphs';
import { Framed } from './Framed';

const RADIUS = 12;
/** Neither the panel nor the browser hears these: Escape ends what is open here, and Ctrl+O is the gallery's. */
const keep = (e: KeyboardEvent) => { e.stopPropagation(); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') e.preventDefault(); };

type Props = {
	item: GalleryItem; w: number; scrollRoot: HTMLElement | null;
	isOpen: boolean; selected: boolean; selecting: boolean; canSelect: boolean; menu: readonly CardMenuOption[]; renaming: boolean;
	onOpen: () => void; onToggleSelect: () => void; onRename: (name: string) => void; onRenameCancel: () => void;
};

export function Sheet({ item, w, scrollRoot, isOpen, selected, selecting, canSelect, menu, renaming, onOpen, onToggleSelect, onRename, onRenameCancel }: Props) {
	const { t, language } = useTranslation();
	const ref = useRef<HTMLDivElement>(null);
	const thumb = useThumb(item, ref, scrollRoot);
	const [menuOpen, setMenuOpen] = useState(false);
	const name = displayName(item.name);

	useEffect(() => {
		if (!menuOpen) return;
		const close = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.nu-sheet-menu, .nu-more-key')) setMenuOpen(false); };
		document.addEventListener('pointerdown', close, true);
		return () => document.removeEventListener('pointerdown', close, true);
	}, [menuOpen]);

	const activate = () => { if (!renaming) { if (selecting && canSelect) onToggleSelect(); else onOpen(); } };
	return (
		<div ref={ref} className="nu-sheet-key" role="button" tabIndex={0} style={{ width: w }} aria-pressed={selecting ? selected : undefined}
			aria-label={(opensFromFiles(item) ? t('gallery.card.openFromFiles', { name }) : name) + (isOpen ? `, ${t('gallery.card.open')}` : '')} data-open={isOpen || undefined} data-menu={menuOpen || undefined}
			onClick={activate} onKeyDown={e => { if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); activate(); }}>
			<Framed w={w} h={Math.round(w * .75)} radius={RADIUS} ring={isOpen}><Picture thumb={thumb} /></Framed>
			{canSelect && <button type="button" className="nu-tick" role="checkbox" aria-checked={selected} aria-label={t('gallery.card.select')} data-shown={selecting || undefined} onClick={e => { e.stopPropagation(); onToggleSelect(); }}><i /></button>}
			<div className="nu-sheet-name">
				{renaming ? <Rename initial={name} onSubmit={onRename} onCancel={onRenameCancel} /> : <b title={item.name}>{name}</b>}
				{menu.length > 0 && !selecting && !renaming && (
					<button type="button" className="nu-more-key" aria-label={t('gallery.card.more')} title={t('gallery.card.more')} aria-haspopup="menu" aria-expanded={menuOpen} onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}><Icon name="more" size={20} /></button>
				)}
			</div>
			<span title={fileSize(item.size, language)}>{relativeDate(item.date, language)}{item.sub && ` · ${item.sub}`}</span>
			{menuOpen && <Menu options={menu} onClose={() => setMenuOpen(false)} />}
		</div>
	);
}

function Picture({ thumb }: { thumb: ThumbResult | null }) {
	const { t } = useTranslation();
	if (thumb?.kind === 'ok') return <img src={thumb.url} alt="" draggable={false} />;
	if (thumb?.kind === 'read' || thumb?.kind === 'big') return <span>{t(thumb.kind === 'big' ? 'gallery.card.tooBig' : 'gallery.card.unreadable')}</span>;
	return null;
}

function Menu({ options, onClose }: { options: readonly CardMenuOption[]; onClose: () => void }) {
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => { ref.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus(); }, []);
	return (
		<div ref={ref} role="menu" className="nu-sheet-menu" data-box onClick={e => e.stopPropagation()} onKeyDown={e => { keep(e); if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}>
			{options.map(o => <button key={o.label} type="button" role="menuitem" disabled={o.disabled} onClick={() => { onClose(); o.onSelect(); }}>{o.label}</button>)}
		</div>
	);
}

function Rename({ initial, onSubmit, onCancel }: { initial: string; onSubmit: (name: string) => void; onCancel: () => void }) {
	const [value, setValue] = useState(initial);
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
	return (
		<input ref={ref} value={value} aria-label={initial} onChange={e => setValue(e.target.value)} onClick={e => e.stopPropagation()} onBlur={onCancel}
			onKeyDown={e => { keep(e); if (e.key === 'Enter') { e.preventDefault(); onSubmit(value); } if (e.key === 'Escape') { e.preventDefault(); onCancel(); } }} />
	);
}
