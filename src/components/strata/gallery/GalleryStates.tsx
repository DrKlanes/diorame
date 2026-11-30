import React, { useEffect, useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { DiInkLoader } from '../../../design-system/DiInkLoader';
import { Ico } from '../../../design-system/Ico';
import { DiModal } from '../modals';
import { useTranslation } from '../../../i18n';

// The gallery's states without cards (v3.27.0): empty tabs, the folder to choose or to reopen, and the walk under way.

const center: React.CSSProperties = {
	display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14,
	minHeight: '100%', padding: '32px 24px', textAlign: 'center',
};

function Line({ dark, strong, children }: { dark: boolean; strong?: boolean; children: React.ReactNode }) {
	return (
		<p style={{
			margin: 0, maxWidth: 420, fontFamily: TYPE.controlLabel.family, lineHeight: 1.5,
			fontWeight: strong ? 700 : 500, fontSize: strong ? 15 : 13,
			color: strong ? dk(dark, T.dark, T.textDark) : dk(dark, T.muted, T.textDarkMuted),
		}}>
			{children}
		</p>
	);
}

export function GalleryEmpty({ dark, title, hint, action }: { dark: boolean; title: string; hint?: string; action?: React.ReactNode }) {
	return (
		<div style={center}>
			<Line dark={dark} strong>{title}</Line>
			{hint && <Line dark={dark}>{hint}</Line>}
			{action}
		</div>
	);
}

export function FolderChoose({ dark, onChoose }: { dark: boolean; onChoose: () => void }) {
	const { t } = useTranslation();
	return (
		<GalleryEmpty
			dark={dark}
			title={t('gallery.folder.emptyTitle')}
			hint={t('gallery.folder.emptyHint')}
			action={<DiModal.PrimaryAction onClick={onChoose}>{t('gallery.folder.choose')}</DiModal.PrimaryAction>}
		/>
	);
}

export function FolderReopen({ dark, name, onReopen, onChoose }: { dark: boolean; name: string; onReopen: () => void; onChoose: () => void }) {
	const { t } = useTranslation();
	const [hov, setHov] = useState(false);
	return (
		<div style={center}>
			<button
				type="button"
				onClick={onReopen}
				onPointerEnter={e => { if (e.pointerType === 'mouse') setHov(true); }}
				onPointerLeave={() => setHov(false)}
				style={{
					display: 'flex', alignItems: 'center', gap: 16, padding: '22px 28px', borderRadius: RADIUS.panel, cursor: 'pointer',
					border: `1px solid ${dk(dark, T.border, T.borderDark)}`, background: hov ? dk(dark, T.light, T.hoverDark) : dk(dark, T.white, 'rgba(255,255,255,0.03)'),
					color: dk(dark, T.dark, T.textDark), textAlign: 'left',
				}}
			>
				<span style={{ color: T.purple }}><Ico name="open" size={32} /></span>
				<span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
					<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 15 }}>{t('gallery.folder.reopen', { name })}</span>
					<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 12, color: dk(dark, T.muted, T.textDarkMuted) }}>{t('gallery.folder.reopenHint')}</span>
				</span>
			</button>
			<DiModal.SecondaryAction onClick={onChoose}>{t('gallery.folder.chooseOther')}</DiModal.SecondaryAction>
		</div>
	);
}

/** «What you look at is not ready yet», inside the panel: the ink loader, small, after 300 ms (a quick walk shows nothing). */
export function GalleryLoading({ dark }: { dark: boolean }) {
	const { t } = useTranslation();
	const [shown, setShown] = useState(false);
	useEffect(() => { const id = setTimeout(() => setShown(true), 300); return () => clearTimeout(id); }, []);
	return (
		<div style={center} role="status" aria-label={t('gallery.folder.loading')}>
			{shown && <DiInkLoader dark={dark} scale={0.5} />}
			{shown && <Line dark={dark}>{t('gallery.folder.loading')}</Line>}
		</div>
	);
}

/** Above the grid of the folder tab: which folder, and «Cambiar». */
export function FolderBar({ dark, name, readOnly, count, onChange }: { dark: boolean; name: string; readOnly: boolean; count: number; onChange: () => void }) {
	const { t } = useTranslation();
	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px 8px', minWidth: 0 }}>
			<span style={{ color: dk(dark, T.muted, T.textDarkMuted) }}><Ico name="open" size={16} /></span>
			<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 13, color: dk(dark, T.dark, T.textDark), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
			<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 12, color: dk(dark, T.muted, T.textDarkMuted), whiteSpace: 'nowrap' }}>
				{t(count === 1 ? 'gallery.folder.countOne' : 'gallery.folder.count', { n: count })}{readOnly ? ` · ${t('gallery.folder.readOnly')}` : ''}
			</span>
			<LinkButton dark={dark} onClick={onChange}>{t('gallery.folder.change')}</LinkButton>
		</div>
	);
}

export function LinkButton({ dark, onClick, children }: { dark: boolean; onClick: () => void; children: React.ReactNode }) {
	return (
		<button type="button" onClick={onClick} style={{
			border: 'none', background: 'transparent', padding: '4px 6px', borderRadius: 6, cursor: 'pointer', whiteSpace: 'nowrap',
			fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 12, color: dk(dark, T.purple, T.purpleLight),
		}}>
			{children}
		</button>
	);
}
