// The table's place in the diorama viewer (v3.32.0): whether it is offered, its button and its screen. The viewer keeps one
// hook and three lines; everything else is loaded when it is asked for (tableLazy.tsx).
import { useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { isTableLaunch, tableWay, TABLE_PUBLIC, type TableWay } from '../../../utils/tableLaunch';
import { USUAL_SPREAD, type TablePick } from '../../../utils/tablePick';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import type { DiorProject } from '../canvas/diorRender';
import { CHIP } from '../viewer/viewerStyles';
import { TableHost } from './tableLazy';

const STILL = { shadow: true, marks: true, spread: USUAL_SPREAD };

/** `search`: the address the viewer was opened with. `onFx`: the viewer's effects, changed from here. `drawing`: the one on
 *  screen now. `sends`: it can go from here to the table of another device (a computer, with the editor's drawing). */
export function useTable({ search, fx, onFx, drawing, sends }: { search: string; fx: ViewerFxPick; onFx: (fx: ViewerFxPick) => void; drawing: () => DiorProject | null; sends: boolean }) {
	const { t } = useTranslation();
	/** This page was opened by a code of «Ponerlo en la mesa». */
	const [asked] = useState(() => isTableLaunch(search));
	const offered = TABLE_PUBLIC || asked;
	const [way, setWay] = useState<TableWay | null | undefined>(undefined);
	const [under, setUnder] = useState(STILL);
	const [shown, setShown] = useState<{ project: DiorProject; arrived: boolean } | null>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		if (!offered) return;
		let gone = false;
		void tableWay().then(w => { if (!gone) setWay(w); });
		return () => { gone = true; };
	}, [offered]);
	const open = (arrived: boolean) => { const project = drawing(); if (project) setShown({ project, arrived }); };
	const close = () => setShown(null);
	// The button comes back with the rest of the controls, once the card is gone.
	const wasShown = useRef(false);
	useEffect(() => { if (wasShown.current && !shown) buttonRef.current?.focus(); wasShown.current = shown !== null; }, [shown]);
	const here = offered && !!way;
	const pick: TablePick = { grunge: fx.grunge, wiggle: fx.wiggle, particles: fx.particles, ...under };
	const onPick = ({ shadow, marks, spread, ...moving }: TablePick) => { setUnder({ shadow, marks, spread }); onFx({ ...fx, ...moving }); };
	return {
		offered, isOpen: shown !== null, close, asked,
		/** What goes along with a drawing sent from here (utils/viewerFraming.ts, SentLook). */
		pick,
		/** What came along with a drawing: what lies under it. Its effects are the viewer's (viewerFxToOpen). */
		take: (sent: TablePick | null | undefined) => setUnder(sent ? { shadow: sent.shadow, marks: sent.marks, spread: sent.spread } : STILL),
		/** A drawing sent to go on the table has just landed: the card that asks for the tap the camera needs. */
		arrive: () => open(true),
		/** The FX menu's rows, where there is a table to put them on, here or at the other end. */
		under: here || (offered && sends) ? { on: under, apple: way === 'apple', change: setUnder } : null,
		/** `brief`: an upright phone, where it sits next to «Activar movimiento». */
		button: (brief: boolean) => here && (
			<button ref={buttonRef} type="button" aria-label={t('viewer.table.button')} onClick={() => open(false)} style={CHIP}>
				<Ico name="table" size={18} />{t(brief ? 'viewer.table.brief' : 'viewer.table.button')}
			</button>
		),
		screen: shown && way !== undefined && <TableHost project={shown.project} arrived={shown.arrived} pick={pick} onPick={onPick} way={way} onClose={close} />,
	};
}
