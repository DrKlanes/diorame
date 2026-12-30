// «Exportar», alone in the top right corner, and what grows out of it: «Llevar a…» (export/TakeTo.tsx).
import { useRef } from 'react';
import { setEspacioOpen } from '../../../../hooks/useEspacioOpen';
import { useTranslation } from '../../../../i18n';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import type { ExportPillProps } from '../../topbar/useExportMenu';
import { TakeTo } from '../export/TakeTo';
import { Icon } from '../glyphs';
import { usePiece, useSheet } from './usePiece';

export function ExportKey(props: ExportPillProps) {
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), name = t('topbar.export.tooltip'), { isOpen, sheet, close, toggle } = useSheet(root, 'export');
	// The larger view of the layers comes out of the same edge: one or the other.
	usePiece(root, 'below', { export: { tip: { text: name, shortcut: localizeShortcut('Ctrl+E', t) }, act: () => { if (!isOpen) setEspacioOpen(false); toggle(); } } });
	return (
		<div ref={root} className="nu-piece nu-export" data-open={isOpen || undefined}>
			<div className="nu-plate" />
			<b aria-hidden="true">{t('topbar.export.takeTo')}</b>
			<div className="nu-keys-row" data-part>
				<button type="button" className="nu-key" data-key="export" aria-label={name} aria-expanded={isOpen}><i /><Icon name="export" /></button>
			</div>
			<div ref={sheet} className="nu-paper" data-box data-joined="top" role="group" aria-label={t('topbar.export.takeTo')}><TakeTo {...props} isOpen={isOpen} close={close} /></div>
		</div>
	);
}
