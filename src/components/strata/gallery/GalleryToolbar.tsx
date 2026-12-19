import React from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { DiSegmentControl } from '../../../design-system/DiSegmentControl';
import { useTranslation } from '../../../i18n';
import type { GallerySort, GalleryTab } from './galleryItems';

// Gallery controls (v3.27.0): Recientes | Carpeta (Abiertos without showDirectoryPicker), search, order, and the
// classic picker on the right. Without Recientes (v3.31.61) a lone tab is not shown.
interface GalleryToolbarProps {
	dark: boolean;
	tab: GalleryTab;
	/** «Recientes» exists here (utils/galleryRecents.ts, recentsAvailable) */
	withRecent: boolean;
	secondTab: 'folder' | 'opened';
	/** «Abiertos» beside «Carpeta», once an OS launch brought several files (v3.27.1) */
	withOpened: boolean;
	onTab: (t: GalleryTab) => void;
	query: string;
	onQuery: (q: string) => void;
	sort: GallerySort;
	onSort: (s: GallerySort) => void;
	onPickFile: () => void;
}

export function GalleryToolbar({ dark, tab, withRecent, secondTab, withOpened, onTab, query, onQuery, sort, onSort, onPickFile }: GalleryToolbarProps) {
	const { t } = useTranslation();
	const field: React.CSSProperties = {
		height: 32, borderRadius: RADIUS.pill, border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
		background: dk(dark, T.white, 'rgba(255,255,255,0.04)'), color: dk(dark, T.dark, T.textDark),
		fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 13, outline: 'none',
	};
	const tabs = [
		...(withRecent ? [{ value: 'recent' as const, label: t('gallery.tab.recent') }] : []),
		{ value: secondTab, label: t(secondTab === 'folder' ? 'gallery.tab.folder' : 'gallery.tab.opened') },
		...(withOpened ? [{ value: 'opened' as const, label: t('gallery.tab.opened') }] : []),
	];
	return (
		<div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: '14px 20px 12px' }}>
			{tabs.length > 1 && (
				<div style={{ width: tabs.length * 100 }}>
					<DiSegmentControl<GalleryTab> dark={dark} value={tab} onChange={onTab} options={tabs} />
				</div>
			)}
			<div style={{ position: 'relative', flex: '1 1 180px', maxWidth: 320 }}>
				<svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={dk(dark, T.muted, T.textDarkMuted)} strokeWidth={2} strokeLinecap="round" style={{ position: 'absolute', left: 12, top: 9 }}>
					<circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
				</svg>
				<input
					type="search"
					value={query}
					onChange={e => onQuery(e.target.value)}
					placeholder={t('gallery.search')}
					aria-label={t('gallery.search')}
					style={{ ...field, width: '100%', padding: '0 12px 0 32px' }}
				/>
			</div>
			<select
				value={sort}
				onChange={e => onSort(e.target.value as GallerySort)}
				aria-label={t('gallery.sort.label')}
				style={{ ...field, padding: '0 12px', cursor: 'pointer' }}
			>
				<option value="new">{t('gallery.sort.new')}</option>
				<option value="old">{t('gallery.sort.old')}</option>
				<option value="name">{t('gallery.sort.name')}</option>
			</select>
			<div style={{ flex: 1 }} />
			<button
				type="button"
				onClick={onPickFile}
				style={{ ...field, padding: '0 16px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
			>
				{t('gallery.pickFile')}
			</button>
		</div>
	);
}
