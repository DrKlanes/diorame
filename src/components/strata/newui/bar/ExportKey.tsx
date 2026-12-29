// «Exportar», alone in the top right corner. What it opens is today's menu (topbar/useExportMenu.tsx),
// with one more way out of the drawing at the end: looking into it as a diorama.
import { useRef } from 'react';
import { useTranslation } from '../../../../i18n';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { canShowDiorama, showDrawingInViewer } from '../../../../utils/viewerOpen';
import { DiSelectorOption } from '../../popovers';
import { useStrata } from '../../StrataContext';
import { ExportGroupHeader, ExportSeparator } from '../../topbar/exportMenuParts';
import { useExportMenu, type ExportPillProps } from '../../topbar/useExportMenu';
import { Icon } from '../glyphs';
import { usePiece } from './usePiece';

export function ExportKey(props: ExportPillProps) {
	const { t } = useTranslation();
	const { state, getState } = useStrata();
	const { open, toggle, anchorRef, menu } = useExportMenu({
		...props,
		last: (
			<>
				<ExportSeparator dark={props.dark} />
				<ExportGroupHeader label={t('topbar.export.group.depth')} dark={props.dark} />
				<DiSelectorOption title={t('topbar.mode.dioramaTooltip')} disabled={!canShowDiorama(state)} onSelect={() => showDrawingInViewer(getState())} />
			</>
		),
	});
	const root = useRef<HTMLDivElement>(null), name = t('topbar.export.tooltip');
	usePiece(root, 'below', { export: { tip: { text: name, shortcut: localizeShortcut('Ctrl+E', t) }, act: toggle } });
	return (
		<div ref={root} className="nu-piece nu-export">
			<div className="nu-plate" />
			<div ref={anchorRef} className="nu-keys-row" data-part>
				<button type="button" className="nu-key" data-key="export" aria-label={name} aria-expanded={open}><i /><Icon name="export" /></button>
			</div>
			{menu}
		</div>
	);
}
