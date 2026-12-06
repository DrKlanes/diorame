import React, { useEffect, useRef, useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { Ico } from '../../../design-system/Ico';
import { useTranslation } from '../../../i18n';
import { isKeyboardFocus } from '../../../utils/inputModality';
import { thumbFor, thumbFromBlob, type ThumbResult } from '../../../utils/galleryThumbs';
import { displayName, relativeDate, fileSize, type GalleryItem } from './galleryItems';
import { opensFromFiles } from './recentPick';

// One .dior of the gallery (v3.27.0): thumbnail on paper, name, «date · size», subfolder. Click / tap / Enter opens it;
// while a selection is going on, it toggles instead. The thumbnail is asked for only when the card nears the visible
// part of the grid (IntersectionObserver on the grid's scroller, 400 px ahead).

export type CardMenuOption = { label: string; onSelect: () => void; disabled?: boolean };

interface GalleryCardProps {
	item: GalleryItem;
	dark: boolean;
	scrollRoot: HTMLElement | null;
	isOpen: boolean;
	selected: boolean;
	selecting: boolean;
	canSelect: boolean;
	menu: readonly CardMenuOption[];
	renaming: boolean;
	onOpen: () => void;
	onToggleSelect: () => void;
	onRename: (name: string) => void;
	onRenameCancel: () => void;
}

// Touch screens have no hover: there the ⋯ button is always shown.
const NO_HOVER = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

// These keys stop here (Esc must not reach the modal): Ctrl/Cmd+O must not reach the browser's own Open either.
const keepOpenShortcut = (e: React.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') e.preventDefault(); };

const DOTS = `radial-gradient(circle, ${T.loader.inkBlue}26 0 30%, transparent 36%) 0 0 / 7px 7px`;

/** Preload: up to ~1200 px below the visible part of the grid (400 px above), so a scroll finds them ready. */
const PRELOAD_MARGIN = '400px 0px 1200px 0px';

function requestThumb(item: GalleryItem, urgent: boolean): Promise<ThumbResult> {
	if (item.recent) return item.recent.thumb ? thumbFromBlob(item.thumbKey, item.recent.thumb) : Promise.resolve({ kind: 'empty' });
	const getFile = () => item.file ? Promise.resolve(item.file) : item.entry?.file ? Promise.resolve(item.entry.file) : item.entry!.handle!.getFile();
	return thumbFor(item.thumbKey, getFile, urgent);
}

export function GalleryCard({ item, dark, scrollRoot, isOpen, selected, selecting, canSelect, menu, renaming, onOpen, onToggleSelect, onRename, onRenameCancel }: GalleryCardProps) {
	const { t, language } = useTranslation();
	const ref = useRef<HTMLDivElement>(null);
	const [thumb, setThumb] = useState<ThumbResult | null>(null);
	const [hovered, setHovered] = useState(false);
	const [kbFocus, setKbFocus] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let live = true;
		const go = (urgent: boolean) => requestThumb(item, urgent).then(r => { if (live) setThumb(r); });
		if (typeof IntersectionObserver === 'undefined') { void go(true); return () => { live = false; }; }
		// Two watchers: near → queued as preload; on screen → moved ahead of every preload still waiting.
		const near = new IntersectionObserver(entries => {
			if (entries.some(e => e.isIntersecting)) { near.disconnect(); void go(false); }
		}, { root: scrollRoot, rootMargin: PRELOAD_MARGIN });
		const onScreen = new IntersectionObserver(entries => {
			if (entries.some(e => e.isIntersecting)) { onScreen.disconnect(); void go(true); }
		}, { root: scrollRoot });
		near.observe(el);
		onScreen.observe(el);
		return () => { live = false; near.disconnect(); onScreen.disconnect(); };
	}, [item.thumbKey, scrollRoot]);   // eslint-disable-line react-hooks/exhaustive-deps

	// The ⋯ menu closes on any press outside it.
	useEffect(() => {
		if (!menuOpen) return;
		const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setMenuOpen(false); };
		document.addEventListener('pointerdown', close, true);
		return () => document.removeEventListener('pointerdown', close, true);
	}, [menuOpen]);

	const activate = () => {
		if (renaming) return;
		if (selecting && canSelect) onToggleSelect(); else onOpen();
	};
	const showCheck = canSelect && (selecting || hovered);
	const sub = item.sub;
	const fromFiles = opensFromFiles(item);
	const text = dk(dark, T.dark, T.textDark);
	const muted = dk(dark, T.muted, T.textDarkMuted);

	return (
		<div
			ref={ref}
			role="button"
			tabIndex={0}
			aria-label={fromFiles ? t('gallery.card.openFromFiles', { name: displayName(item.name) }) : displayName(item.name)}
			aria-pressed={selecting ? selected : undefined}
			onClick={activate}
			onKeyDown={e => {
				if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
				e.preventDefault();
				e.stopPropagation();
				activate();
			}}
			onFocus={e => setKbFocus(isKeyboardFocus(e.currentTarget))}
			onBlur={() => setKbFocus(false)}
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			style={{
				position: 'relative', display: 'flex', flexDirection: 'column', gap: 6, padding: 8, cursor: renaming ? 'default' : 'pointer',
				borderRadius: RADIUS.fxRow + 4, outline: kbFocus ? `2px solid ${T.purple}` : 'none', outlineOffset: 0,
				background: selected ? dk(dark, T.purple10, 'rgba(154,15,249,0.18)') : hovered ? dk(dark, T.light, T.hoverDark) : 'transparent',
				zIndex: menuOpen ? 2 : undefined, transition: 'background 0.1s',
			}}
		>
			<div style={{
				position: 'relative', aspectRatio: '4 / 3', borderRadius: RADIUS.fxRow, overflow: 'hidden', background: T.loader.paper,
				boxShadow: selected ? `inset 0 0 0 2px ${T.purple}` : dk(dark, `inset 0 0 0 1px ${T.border}`, 'none'),
			}}>
				{thumb === null && <div style={{ position: 'absolute', inset: 0, background: DOTS }} />}
				{thumb?.kind === 'ok' && (
					<img src={thumb.url} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
				)}
				{(thumb?.kind === 'read' || thumb?.kind === 'big') && (
					<span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, textAlign: 'center', fontFamily: TYPE.controlLabel.family, fontWeight: 600, fontSize: 12, color: T.muted }}>
						{t(thumb.kind === 'big' ? 'gallery.card.tooBig' : 'gallery.card.unreadable')}
					</span>
				)}
				{isOpen && (
					<span style={{ position: 'absolute', left: 8, bottom: 8, padding: '2px 8px', borderRadius: RADIUS.pill, background: T.purple, color: T.white, fontFamily: TYPE.badge.family, fontWeight: 700, fontSize: 10, letterSpacing: '0.02em' }}>
						{t('gallery.card.open')}
					</span>
				)}
				{showCheck && (
					<button
						type="button"
						role="checkbox"
						aria-checked={selected}
						aria-label={t('gallery.card.select')}
						onClick={e => { e.stopPropagation(); onToggleSelect(); }}
						style={{
							position: 'absolute', left: 8, top: 8, width: 22, height: 22, borderRadius: 6, padding: 0, cursor: 'pointer',
							display: 'flex', alignItems: 'center', justifyContent: 'center',
							background: selected ? T.purple : 'rgba(255,255,255,0.92)', border: selected ? 'none' : `1.5px solid ${T.muted}`, color: T.white,
						}}
					>
						{selected && <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>}
					</button>
				)}
				{menu.length > 0 && !selecting && !renaming && (hovered || menuOpen || kbFocus || NO_HOVER) && (
					<button
						type="button"
						aria-label={t('gallery.card.more')}
						aria-haspopup="menu"
						aria-expanded={menuOpen}
						onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}
						style={{
							position: 'absolute', right: 8, top: 8, width: 28, height: 28, borderRadius: RADIUS.iconBtn, border: 'none', padding: 0, cursor: 'pointer',
							display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.92)', color: T.dark,
						}}
					>
						<svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
					</button>
				)}
			</div>
			{renaming ? (
				<RenameField initial={displayName(item.name)} dark={dark} onSubmit={onRename} onCancel={onRenameCancel} />
			) : (
				<span title={item.name} style={{ minWidth: 0, fontFamily: TYPE.fileName.family, fontWeight: TYPE.fileName.weight, fontSize: TYPE.fileName.size, color: text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
					{displayName(item.name)}
				</span>
			)}
			<span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 11, color: muted, marginTop: -4 }}>
				<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
					{t('gallery.card.meta', { date: relativeDate(item.date, language), size: fileSize(item.size, language) })}
				</span>
				{fromFiles && <Ico name="open" size={12} />}
			</span>
			{sub && (
				<span title={sub} style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 11, color: muted, marginTop: -4, minWidth: 0 }}>
					<Ico name="open" size={12} />
					<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>
				</span>
			)}
			{menuOpen && <CardMenu options={menu} dark={dark} onClose={() => setMenuOpen(false)} />}
		</div>
	);
}

function CardMenu({ options, dark, onClose }: { options: readonly CardMenuOption[]; dark: boolean; onClose: () => void }) {
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => { ref.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus(); }, []);
	return (
		<div
			ref={ref}
			role="menu"
			onClick={e => e.stopPropagation()}
			onKeyDown={e => {
				e.stopPropagation();
				keepOpenShortcut(e);
				if (e.key === 'Escape') { e.preventDefault(); onClose(); }
			}}
			style={{
				position: 'absolute', right: 8, top: 44, minWidth: 190, padding: 4, borderRadius: 12, zIndex: 3,
				background: dk(dark, T.white, T.panelDarkOpaque), boxShadow: dk(dark, '0 8px 28px rgba(0,0,0,0.18)', '0 8px 28px rgba(0,0,0,0.6)'),
				border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
			}}
		>
			{options.map(o => (
				<MenuRow key={o.label} option={o} dark={dark} onClose={onClose} />
			))}
		</div>
	);
}

function MenuRow({ option, dark, onClose }: { option: CardMenuOption; dark: boolean; onClose: () => void }) {
	const [hov, setHov] = useState(false);
	return (
		<button
			type="button"
			role="menuitem"
			disabled={option.disabled}
			onClick={() => { onClose(); option.onSelect(); }}
			onPointerEnter={e => { if (e.pointerType === 'mouse') setHov(true); }}
			onPointerLeave={() => setHov(false)}
			style={{
				display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 8, border: 'none',
				cursor: option.disabled ? 'not-allowed' : 'pointer', opacity: option.disabled ? 0.4 : 1,
				background: hov && !option.disabled ? dk(dark, T.light, T.hoverDark) : 'transparent',
				fontFamily: TYPE.controlLabel.family, fontWeight: 600, fontSize: 13, color: dk(dark, T.dark, T.textDark),
			}}
		>
			{option.label}
		</button>
	);
}

function RenameField({ initial, dark, onSubmit, onCancel }: { initial: string; dark: boolean; onSubmit: (n: string) => void; onCancel: () => void }) {
	const [value, setValue] = useState(initial);
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
	return (
		<input
			ref={ref}
			value={value}
			onChange={e => setValue(e.target.value)}
			onClick={e => e.stopPropagation()}
			onKeyDown={e => {
				// Esc ends the rename, never the panel: the modal listens on document.
				e.stopPropagation();
				keepOpenShortcut(e);
				if (e.key === 'Enter') { e.preventDefault(); onSubmit(value); }
				if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
			}}
			onBlur={onCancel}
			aria-label={displayName(initial)}
			style={{
				width: '100%', height: 26, padding: '0 8px', borderRadius: 8, outline: 'none',
				border: `1.5px solid ${T.purple}`, background: dk(dark, T.white, 'rgba(255,255,255,0.06)'),
				fontFamily: TYPE.fileName.family, fontWeight: TYPE.fileName.weight, fontSize: TYPE.fileName.size, color: dk(dark, T.dark, T.textDark),
			}}
		/>
	);
}
