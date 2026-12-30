// «Llevar a…», alone in the top right corner, and the panel that grows out of it (export/TakeTo.tsx). Today's interface calls it «Exportar».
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
	const root = useRef<HTMLDivElement>(null), name = t('topbar.export.takeTo'), { isOpen, sheet, close, toggle } = useSheet(root, 'export');
	// The larger view of the layers comes out of the same edge: one or the other.
	usePiece(root, 'below', { export: { tip: { text: name, shortcut: localizeShortcut('Ctrl+E', t) }, act: () => { if (!isOpen) setEspacioOpen(false); toggle(); } } });
	return (
		<div ref={root} className="nu-piece nu-export" data-open={isOpen || undefined}>
			<div className="nu-plate" />
			<div className="nu-keys-row" data-part>
				<button type="button" className="nu-key" data-key="export" aria-expanded={isOpen}><i /><span>{name}</span><Icon name="export" /></button>
			</div>
			<div ref={sheet} className="nu-paper" data-box data-joined="top" role="group" aria-label={name}><TakeTo {...props} isOpen={isOpen} close={close} /></div>
		</div>
	);
}
