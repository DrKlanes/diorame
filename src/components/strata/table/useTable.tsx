// The table's place in the diorama viewer (v3.32.0): whether it is offered, its button and its screen. The viewer keeps one
// hook and three lines; everything else is loaded when it is asked for (tableLazy.tsx).
import { useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { isTableLaunch, tableWay, TABLE_PUBLIC, type TableWay } from '../../../utils/tableLaunch';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import type { DiorProject } from '../canvas/diorRender';
import { CHIP } from '../viewer/viewerStyles';
import { TableHost } from './tableLazy';

/** `search`: the address the viewer was opened with. `drawing`: the one on screen now. */
export function useTable(search: string, fx: ViewerFxPick, drawing: () => DiorProject | null) {
	const { t } = useTranslation();
	const [offered] = useState(() => TABLE_PUBLIC || isTableLaunch(search));
	const [way, setWay] = useState<TableWay | null | undefined>(undefined);
	const [shadow, setShadow] = useState(true);
	const [shown, setShown] = useState<{ project: DiorProject; arrived: boolean } | null>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		if (!offered) return;
		let gone = false;
		void tableWay().then(w => { if (!gone) setWay(w); });
		return () => { gone = true; };
	}, [offered]);
	const open = (arrived: boolean) => { const project = drawing(); if (project) setShown({ project, arrived }); };
	const close = () => { setShown(null); buttonRef.current?.focus(); };
	const here = offered && !!way;
	return {
		offered, isOpen: shown !== null, close,
		/** A drawing sent to go on the table has just landed: the card that asks for the tap the camera needs. */
		arrive: () => open(true),
		/** The FX menu's row, where there is a table to cast it on. */
		shadow: here ? { on: shadow, toggle: () => setShadow(s => !s) } : null,
		/** `brief`: an upright phone, where it sits next to «Activar movimiento». */
		button: (brief: boolean) => here && (
			<button ref={buttonRef} type="button" aria-label={t('viewer.table.button')} onClick={() => open(false)} style={CHIP}>
				<Ico name="table" size={18} />{t(brief ? 'viewer.table.brief' : 'viewer.table.button')}
			</button>
		),
		screen: shown && way !== undefined && <TableHost project={shown.project} arrived={shown.arrived} fx={fx} shadow={shadow} way={way} onClose={close} />,
	};
}
