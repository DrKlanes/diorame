// «Ponerlo en la mesa» (v3.32.0), from the press to the camera: makes what the table needs and opens it. A camera only opens
// from a recent tap: when the making takes longer than that, or when the drawing has just arrived from a computer
// (`arrived`), a card asks for one. Everything heavy is loaded from here on (three.js only for Android).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ico } from '../../../design-system';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { analytics } from '../../../analytics/analytics';
import type { TableWay } from '../../../utils/tableLaunch';
import type { TablePick } from '../../../utils/tablePick';
import type { DiorProject } from '../canvas/diorRender';
import { CloseButton } from '../viewer/CloseButton';
import { CARD, CARD_ROOM, CHOSEN, RAISED, SMALL, SOLID, UNCHOSEN } from '../viewer/viewerStyles';
import { ReloadButton } from '../send/ReloadButton';
import type { ArHint, ArTable } from './arTable';
import { NOTHING } from './bakeTable';
import { prepareAppleTable } from './appleTable';
import { TableOverlay } from './TableOverlay';
import { SpreadPicker } from './SpreadPicker';
import { TableFxButtons } from './TableFxButtons';

export type TableHostProps = {
	project: DiorProject;
	/** The viewer's own choice: changed on the card or over the camera, it changes there too. */
	pick: TablePick; onPick: (pick: TablePick) => void;
	/** null: this device has no table to offer, and a link brought it here all the same. */
	way: TableWay | null;
	arrived: boolean;
	onClose: () => void;
};
type Phase = 'making' | 'ready' | 'open' | 'empty' | 'failed' | 'camera' | 'unavailable' | 'unsupported';
const WORDS = {
	empty: 'viewer.table.empty', failed: 'viewer.table.failed', camera: 'viewer.table.camera', unavailable: 'viewer.send.unavailable', unsupported: 'viewer.table.unsupported',
} as const;

export default function TableHost({ project, pick, onPick, way, arrived, onClose }: TableHostProps) {
	const { t } = useTranslation();
	const [phase, setPhase] = useState<Phase>(way ? 'making' : 'unsupported');
	const [attempt, setAttempt] = useState(0);
	// The card that asks for the tap, with what can still be changed. Once up it stays: a change makes the file again, and the
	// camera must not open by itself from the tap that changed it.
	const [asking, setAsking] = useState(arrived);
	const chosen = useRef(pick); chosen.current = pick;
	const [tuning, setTuning] = useState(false);      // «Ajustes»: closed to begin with, one button is what matters (v3.32.4)
	const [hint, setHint] = useState<ArHint>('look');
	const [bare, setBare] = useState(false);          // the controls put away by a tap
	const [measures, setMeasures] = useState({ size: 0, spread: 0 });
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
		const read = () => { const a = table.current; if (a) setMeasures({ size: a.sizeNow(), spread: a.spreadNow() }); };
		const make = async () => {
			if (way === 'apple') {
				const look = await prepareAppleTable(project, chosen.current, isCurrent);
				opener.current = async () => { look(); close.current(); };
				return;
			}
			const { prepareArTable } = await import('./arTable').catch(() => { throw new Error('unavailable'); });
			const made = await prepareArTable(project, isCurrent);
			free = made.free;
			opener.current = async () => {
				setBare(false);
				table.current = await made.open(overlay.current!, chosen.current, {
					onHint: setHint, onResized: read, onTapped: () => setBare(b => !b),
					onEnd: placed => { table.current = null; if (placed) analytics.tablePlaced(); if (!gone) close.current(); },
				});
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
	// Apple's file is written with the choice inside; Android takes it when the camera opens.
	}, [attempt, way === 'apple' ? JSON.stringify(pick) : '']); // eslint-disable-line react-hooks/exhaustive-deps

	const card = useRef<HTMLDivElement>(null);
	useEffect(() => { card.current?.focus(); }, []);
	const failed = phase === 'making' || phase === 'ready' || phase === 'open' ? null : WORDS[phase];
	const change = (next: TablePick) => { onPick(next); table.current?.setPick(next); if (way === 'apple') setPhase('making'); };
	return (
		<>
			{phase !== 'open' && (
				<div ref={card} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('viewer.table.button')} style={{ ...CARD_ROOM, zIndex: 2, outline: 'none', background: T.viewer.backdrop }}>
					<div style={CARD}>
						<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
							<strong role={failed ? 'alert' : 'status'} style={{ flex: 1, fontSize: failed ? 14 : 17 }}>{t(failed ?? (arrived ? 'viewer.table.arrived' : phase === 'making' ? 'viewer.table.making' : 'viewer.table.ready'))}</strong>
							{!arrived && <CloseButton onClick={onClose} />}
						</div>
						{!failed && asking && <span>{t('viewer.table.where')}</span>}
						{!failed && asking && (
							<button type="button" disabled={phase !== 'ready'} onClick={() => void open()} style={{ ...SOLID, opacity: phase === 'ready' ? 1 : 0.55 }}>
								<Ico name="table" size={18} />{t(phase === 'ready' ? 'viewer.table.button' : 'viewer.table.making')}
							</button>
						)}
						{phase === 'camera' && <button type="button" onClick={() => void open()} style={SOLID}>{t('viewer.receive.retry')}</button>}
						{phase === 'failed' && <button type="button" onClick={() => { setPhase('making'); setAttempt(a => a + 1); }} style={SOLID}>{t('viewer.receive.retry')}</button>}
						{phase === 'unavailable' && <ReloadButton />}
						<div style={{ display: 'flex', gap: 8 }}>
							{!failed && asking && (
								<button type="button" aria-expanded={tuning} onClick={() => setTuning(o => !o)} style={{ ...RAISED, flex: 1 }}>
									{t('viewer.table.settings')}<Ico name={tuning ? 'chevron-up' : 'chevron-down'} size={16} />
								</button>
							)}
							{arrived && <button type="button" onClick={onClose} style={{ ...RAISED, flex: 1 }}>{t('viewer.table.justLook')}</button>}
						</div>
						{!failed && asking && tuning && <>
							<div role="group" aria-label={t('viewer.fx')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><TableFxButtons apple={way === 'apple'} pick={pick} onPick={change} on={CHOSEN} off={UNCHOSEN} /></div>
							<SpreadPicker spread={pick.spread} onPick={spread => change({ ...pick, spread })} />
						</>}
						{!failed && <span style={SMALL}>{t('viewer.table.private')}</span>}
					</div>
				</div>
			)}
			{way === 'android' && (
				<TableOverlay ref={overlay} shown={phase === 'open'} hint={hint} bare={bare} pick={pick} measures={measures} onPick={change}
					onSize={m => { table.current?.size(m); setMeasures(s => ({ ...s, size: m })); }}
					onSpread={v => { table.current?.spread(v); setMeasures(s => ({ ...s, spread: v })); }}
					onDrop={() => table.current?.drop()} onAgain={() => table.current?.again()} onExit={() => table.current?.end()} />
			)}
		</>
	);
}
