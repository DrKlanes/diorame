// The table's place in the diorama viewer: whether it is offered, its button and its screen. The viewer keeps one
// hook and three lines; everything else is loaded when it is asked for (tableLazy.tsx).
import { useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { withoutSwitch } from '../../../utils/newInterface';
import { betterBrowser, isTableLaunch, tableWay, TABLE_PUBLIC, type TableWay } from '../../../utils/tableLaunch';
import { rememberedUnder, rememberUnder, type TablePick, type UnderPick } from '../../../utils/tablePick';
import type { ViewerFxPick } from '../../../utils/viewerFx';
import type { DiorProject } from '../canvas/diorRender';
import { worn } from '../viewer/look';
import { CHIP } from '../viewer/viewerStyles';
import { canWalk } from './inkSplit';
import { TableHost } from './tableLazy';
import { standing } from './tablePlans';

/** How Android's camera left it, for the next time it opens on the same drawing: long side, m, and the spacing of its slider,
 *  which holds while the one chosen outside is still `spread`. */
export type TableMeasures = { size?: number; depth?: number; spread?: number };

/** `address`: the one the viewer was opened with. `onFx`: the viewer's effects, changed from here. `drawing`: the one on
 *  screen now. `sends`: it can go from here to the table of another device (the editor's drawing). */
export function useTable({ address, fx, onFx, drawing, sends }: { address: { search: string; hash: string }; fx: ViewerFxPick; onFx: (fx: ViewerFxPick) => void; drawing: () => DiorProject | null; sends: boolean }) {
	const { t } = useTranslation();
	/** This page was opened by a code of «Ponerlo en la mesa», and this is the link of that code. */
	const [asked] = useState(() => isTableLaunch(address.search));
	const [link] = useState(() => withoutSwitch(`${window.location.origin}${window.location.pathname}${address.search}${address.hash}`));
	const offered = TABLE_PUBLIC || asked;
	const [way, setWay] = useState<TableWay | null | undefined>(undefined);
	const [under, setUnder] = useState(rememberedUnder);
	const [shown, setShown] = useState<{ project: DiorProject; arrived: boolean } | null>(null);
	const measures = useRef<TableMeasures>({});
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
	const change = (next: UnderPick) => { rememberUnder(under, next); setUnder(next); };
	const onPick = ({ shadow, marks, spread, ...moving }: TablePick) => { change({ shadow, marks, spread }); onFx({ ...fx, ...moving }); };
	const browser = asked && way === null ? betterBrowser(navigator) : null;
	const now = offered ? drawing() : null, layers = now ? standing(now) : 0;
	const dress = worn();
	const here = !!way && layers > 0, sendsOut = offered && sends && way === null && layers > 0;
	const walks = now !== null && canWalk(now);
	const pick: TablePick = { grunge: fx.grunge, wiggle: fx.wiggle, particles: fx.particles, ink: fx.ink && walks, ...under };
	return {
		isOpen: shown !== null, close, asked,
		/** The drawing has ink that can walk, here and on a table. */
		walks,
		/** This device has no table, and the drawing can go to one that has: any computer, with a touch screen too. */
		sendsOut,
		/** The drawing arrived where its table cannot be opened, and another browser of this device can: the link has to live on. */
		stranded: browser !== null,
		/** What goes along with a drawing sent from here (utils/viewerFraming.ts, SentLook). */
		pick,
		/** What came along with a drawing: what lies under it, or how this device had it. Its effects are the viewer's (viewerFxToOpen). */
		take: (sent: TablePick | null | undefined) => { measures.current = {}; setUnder(sent ? { shadow: sent.shadow, marks: sent.marks, spread: sent.spread } : rememberedUnder()); },
		/** A drawing sent to go on the table has just landed: the card that asks for the tap the camera needs. */
		arrive: () => open(true),
		/** The FX menu's rows, where there is a table to put them on, here or at the other end. */
		under: here || sendsOut ? { on: under, apple: way === 'apple', layered: layers > 1, change } : null,
		/** `brief`: an upright phone, where it sits next to «Activar movimiento». */
		button: (brief: boolean) => here && (dress ? <dress.Act ref={buttonRef} onClick={() => open(false)}>{t(brief ? 'viewer.table.brief' : 'viewer.table.button')}</dress.Act> : (
			<button ref={buttonRef} type="button" aria-label={t('viewer.table.button')} onClick={() => open(false)} style={CHIP}>
				<Ico name="table" size={18} />{t(brief ? 'viewer.table.brief' : 'viewer.table.button')}
			</button>
		)),
		screen: shown && way !== undefined && <TableHost project={shown.project} layered={standing(shown.project) > 1} arrived={shown.arrived} pick={pick} walks={canWalk(shown.project)} onPick={onPick} way={way} elsewhere={browser && { browser, link }} measures={measures} onClose={close} />,
	};
}
