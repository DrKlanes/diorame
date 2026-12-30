// «Ponerlo en la mesa», from the press to the camera: makes what the table needs and opens it. A camera only opens
// from a recent tap: when the making takes longer than that, or when the drawing has just arrived from a computer
// (`arrived`), a card asks for one. Everything heavy is loaded from here on (three.js only for Android).
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Ico } from '../../../design-system';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { analytics } from '../../../analytics/analytics';
import type { TableWay } from '../../../utils/tableLaunch';
import type { TablePick } from '../../../utils/tablePick';
import type { DiorProject } from '../canvas/diorRender';
import { CloseButton } from '../viewer/CloseButton';
import { worn } from '../viewer/look';
import { CARD, CARD_ROOM, CHOSEN, RAISED, SMALL, SOLID, UNCHOSEN } from '../viewer/viewerStyles';
import { useShortWindow } from '../viewer/viewerFxMenu';
import { ReloadButton } from '../send/ReloadButton';
import type { ArHint, ArTable } from './arTable';
import { NOTHING } from './bakeTable';
import { prepareAppleTable } from './appleTable';
import { TableOverlay } from './TableOverlay';
import { SpreadPicker } from './SpreadPicker';
import { TableElsewhere } from './TableElsewhere';
import { TableFxButtons } from './TableFxButtons';
import type { TableMeasures } from './useTable';

export type TableHostProps = {
	project: DiorProject;
	/** More than one layer: they can be spread. */
	layered: boolean;
	/** The viewer's own choice: changed on the card or over the camera, it changes there too. */
	pick: TablePick; onPick: (pick: TablePick) => void;
	/** «Tinta viva» has something to move (inkSplit.ts). */
	walks: boolean;
	/** null: this device has no table to offer, and a link brought it here all the same. */
	way: TableWay | null;
	arrived: boolean;
	/** Another browser of this device can, and the link that opens the drawing in it. */
	elsewhere: { browser: 'safari' | 'chrome'; link: string } | null;
	/** What Android's camera left, for the next time. */
	measures: MutableRefObject<TableMeasures>;
	onClose: () => void;
};
type Phase = 'making' | 'ready' | 'open' | 'empty' | 'failed' | 'camera' | 'unavailable' | 'unsupported';
const WORDS = {
	empty: 'viewer.table.empty', failed: 'viewer.table.failed', camera: 'viewer.table.camera', unavailable: 'viewer.send.unavailable', unsupported: 'viewer.table.unsupported',
} as const;

/** Where the card comes up before the camera even when a tap could open it at once. On iPhone and iPad it is the last moment to
 *  choose, and the camera has no words of ours: with the card, one button always does the same (the audit's proposal;
 *  the coordinator's decision, not Moisés's: at false the camera opens by itself again when the drawing is quick to make). */
const CARD_FIRST: Record<TableWay, boolean> = { apple: true, android: false };

export default function TableHost({ project, layered, pick, onPick, walks, way, arrived, elsewhere, measures, onClose }: TableHostProps) {
	const { t } = useTranslation();
	const [phase, setPhase] = useState<Phase>(way ? 'making' : 'unsupported');
	const [attempt, setAttempt] = useState(0);
	// The card that asks for the tap, with what can still be changed. Once up it stays: a change makes the file again, and the
	// camera must not open by itself from the tap that changed it.
	const [asking, setAsking] = useState(arrived || (way !== null && CARD_FIRST[way]));
	const chosen = useRef(pick); chosen.current = pick;
	const [tuning, setTuning] = useState(false);      // «Ajustes»: closed to begin with, one button is what matters
	const [hint, setHint] = useState<ArHint>('look');
	const [bare, setBare] = useState(false);          // the controls put away by a tap
	const [real, setReal] = useState({ size: 0, spread: 0 });
	const read = useCallback(() => {
		const a = table.current; if (!a) return;
		const size = a.sizeNow(), depth = a.spreadNow();
		setReal({ size, spread: depth }); measures.current = { size, depth, spread: chosen.current.spread };
	}, [measures]);
	const overlay = useRef<HTMLDivElement>(null);
	const opener = useRef<(() => Promise<void>) | null>(null), table = useRef<ArTable | null>(null), opening = useRef(false);
	const close = useRef(onClose); close.current = onClose;

	const open = useCallback(async () => {
		if (!opener.current || opening.current) return;      // a second tap while the camera opens would be refused, and read as a failure
		opening.current = true;
		try { await opener.current(); analytics.tableOpened(way!); }
		catch (e) { console.warn('[table] camera', e); setPhase('camera'); analytics.tableFailed('camera'); }
		finally { opening.current = false; }
	}, [way]);

	useEffect(() => {
		if (!way) { analytics.tableFailed('unsupported'); return; }
		let gone = false, free = () => {};
		const isCurrent = () => !gone;
		const make = async () => {
			if (way === 'apple') {
				const look = await prepareAppleTable(project, chosen.current, isCurrent);
				opener.current = async () => { look(); close.current(); };
				return;
			}
			const { prepareArTable } = await import('./arTable').catch(() => { throw new Error('unavailable'); });
			const made = await prepareArTable(project, chosen.current.ink === true, isCurrent);
			free = made.free;
			opener.current = async () => {
				setBare(false);
				table.current = await made.open(overlay.current!, chosen.current, {
					onHint: setHint, onResized: read, onTapped: () => setBare(b => !b),
					onEnd: placed => { table.current = null; if (placed) analytics.tablePlaced(); if (!gone) close.current(); },
				});
				const last = measures.current;
				if (last.size !== undefined) table.current.size(last.size);
				if (last.depth !== undefined && last.spread === chosen.current.spread) table.current.spread(last.depth);
				read(); setPhase('open');
			};
		};
		make().then(() => {
			if (gone) return;
			setPhase('ready');
			if (!asking && navigator.userActivation?.isActive) void open();
			else setAsking(true);
		}).catch((e: unknown) => {
			if (gone) return;
			const said = e instanceof Error ? e.message : '', why = said === NOTHING ? 'empty' : said === 'unavailable' ? 'unavailable' : 'failed';
			console.warn('[table]', e); setPhase(why); analytics.tableFailed(why === 'failed' ? 'making' : why);
		});
		return () => { gone = true; table.current?.end(); opener.current = null; free(); };
	// Apple's file is written with the choice inside; Android takes it when the camera opens, all but the ink (`change`).
	}, [attempt, way === 'apple' ? JSON.stringify(pick) : '']); // eslint-disable-line react-hooks/exhaustive-deps

	const card = useRef<HTMLDivElement>(null), short = useShortWindow(card);
	useEffect(() => { card.current?.focus(); }, []);
	const failed = phase === 'making' || phase === 'ready' || phase === 'open' ? null : WORDS[phase];
	const change = (next: TablePick) => {
		onPick(next); table.current?.setPick(next);
		const again = way === 'android' && !table.current && next.ink !== pick.ink;
		if (again) setAttempt(a => a + 1);
		if (again || way === 'apple') setPhase('making');
	};
	const control = way === 'apple' && layered;
	const title = failed ? (elsewhere && phase === 'unsupported' ? 'viewer.table.elsewhere' : failed) : arrived ? 'viewer.table.arrived' : asking ? 'viewer.table.before' : 'viewer.table.making';
	const where = way !== 'apple' ? 'viewer.table.where' : control && pick.marks ? 'viewer.table.whereControl' : 'viewer.table.whereApple';
	// A phone on its side has no height for the settings under the rest: they go beside it.
	const beside = short && tuning && asking && !failed;
	const note = !failed && <span style={SMALL}>{t('viewer.table.private')}</span>;
	const column = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 } as const;
	const dress = worn(), again = () => { setPhase('making'); setAttempt(a => a + 1); };
	return (
		<>
			{dress && phase !== 'open' && (
				<dress.TableCard ref={card} title={t(failed && !elsewhere ? 'viewer.table.button' : title)} onClose={arrived ? undefined : onClose} failed={failed && !(elsewhere && phase === 'unsupported') ? t(failed) : null}
					where={!failed && asking ? t(where) : null} main={!failed && asking ? { name: t(phase === 'ready' ? 'viewer.table.button' : 'viewer.table.making'), ready: phase === 'ready', onAct: () => void open() } : null}
					instead={phase === 'unsupported' ? elsewhere && <TableElsewhere {...elsewhere} />
						: phase === 'unavailable' ? <dress.Acts><ReloadButton /></dress.Acts>
						: (phase === 'camera' || phase === 'failed') && <dress.Acts><dress.Act main onClick={phase === 'camera' ? () => void open() : again}>{t('viewer.receive.retry')}</dress.Act></dress.Acts>}
					onJustLook={arrived ? onClose : undefined} note={failed ? null : t('viewer.table.private')} settings={!failed && asking ? { open: tuning, onToggle: () => setTuning(o => !o), layered } : null}
					beside={beside} pick={pick} onPick={change} walks={walks} control={control} />
			)}
			{!dress && phase !== 'open' && (
				<div ref={card} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('viewer.table.button')} style={{ ...CARD_ROOM, zIndex: 2, outline: 'none', background: T.viewer.backdrop }}>
					<div style={beside ? { ...CARD, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, maxWidth: 700 } : CARD}>
						<div style={column}>
							<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
								<strong role={failed ? 'alert' : 'status'} style={{ flex: 1, fontSize: failed && !elsewhere ? 14 : 17 }}>{t(title)}</strong>
								{!arrived && <CloseButton onClick={onClose} />}
							</div>
							{!failed && asking && <span>{t(where)}</span>}
							{!failed && asking && (
								<button type="button" disabled={phase !== 'ready'} onClick={() => void open()} style={{ ...SOLID, opacity: phase === 'ready' ? 1 : 0.55 }}>
									<Ico name="table" size={18} /><span role="status">{t(phase === 'ready' ? 'viewer.table.button' : 'viewer.table.making')}</span>
								</button>
							)}
							{phase === 'unsupported' && elsewhere && <TableElsewhere {...elsewhere} />}
							{phase === 'camera' && <button type="button" onClick={() => void open()} style={SOLID}>{t('viewer.receive.retry')}</button>}
							{phase === 'failed' && <button type="button" onClick={again} style={SOLID}>{t('viewer.receive.retry')}</button>}
							{phase === 'unavailable' && <ReloadButton />}
							<div style={{ display: 'flex', gap: 8 }}>
								{!failed && asking && (
									<button type="button" aria-expanded={tuning} onClick={() => setTuning(o => !o)} style={{ ...RAISED, flex: 1 }}>
										{t('viewer.table.settings')}<Ico name={tuning ? 'chevron-up' : 'chevron-down'} size={16} />
									</button>
								)}
								{arrived && <button type="button" onClick={onClose} style={{ ...RAISED, flex: 1 }}>{t('viewer.table.justLook')}</button>}
							</div>
							{(beside || !tuning) && note}
						</div>
						{!failed && asking && tuning && (
							<div style={column}>
								<div role="group" aria-label={t('viewer.fx')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><TableFxButtons control={control} walks={walks} pick={pick} onPick={change} on={CHOSEN} off={UNCHOSEN} /></div>
								{layered && <SpreadPicker spread={pick.spread} onPick={spread => change({ ...pick, spread })} />}
								{!beside && note}
							</div>
						)}
					</div>
				</div>
			)}
			{way === 'android' && (
				<TableOverlay ref={overlay} layered={layered} walks={walks} shown={phase === 'open'} hint={hint} bare={bare} pick={pick} measures={real} onPick={change}
					onSize={m => { table.current?.size(m); read(); }}
					onSpread={v => { table.current?.spread(v); read(); }}
					onDrop={() => table.current?.drop()} onAgain={() => table.current?.again()} onExit={() => table.current?.end()} />
			)}
		</>
	);
}
