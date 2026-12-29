import { DiPill, DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { useExportMenu, type ExportPillProps } from './useExportMenu';

export type { ExportPillProps };

export function ExportPill(props: ExportPillProps) {
	const { dark } = props;
	const { t } = useTranslation();
	const { open, toggle, anchorRef, menu } = useExportMenu(props);
	return (
		<>
			<DiPill dark={dark} height={40} padding="0 6px" gap={2}>
				<div ref={anchorRef}>
					<DiActionButton
						name="export"
						onClick={toggle}
						dark={dark}
						active={open}
						activeStyle="wash"
						tooltip={t('topbar.export.tooltip')}
						shortcut="Ctrl+E"
					/>
				</div>
			</DiPill>
			{menu}
		</>
	);
}
